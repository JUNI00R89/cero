// Gastos fijos: cosas que pagas todos los meses (arriendo, streaming,
// internet). El usuario los define una sola vez; cada mes aparecen como
// "pendiente" hasta que los marca como pagados.
//
// IMPORTANTE: marcar un gasto fijo como pagado SÍ crea una transacción real
// (vía offlineTransacciones.crear). Por defecto solo pasa cuando el usuario
// toca el botón. Si el usuario activa "Registrar solo" en un gasto fijo
// (campo `automatico`), la app lo registra por él el día de vencimiento
// (ver registrarGastosFijosAutomaticos) y le avisa con una notificación;
// puede deshacerlo como cualquier otro pago.
//
// Ingresos fijos (sueldo, quincena, un arriendo que te pagan) se guardan en
// la misma lista con `tipo: 'INGRESO'`. Funcionan igual: "pagado" significa
// "recibido" y la transacción que se crea es un ingreso. Los registros sin
// `tipo` son gastos (así quedan los que ya existían).
//
// La transacción que se crea usa como fecha el DÍA DE VENCIMIENTO configurado
// (ej: "se paga el 5"), no el día en que el usuario realmente tocó el botón
// — así los reportes mensuales quedan con fechas consistentes aunque pagues
// unos días antes o después cada vez.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { fechaLocalHoy, horaLocalAhora } from '../utils/fechas';
import { crear, eliminar } from './offlineTransacciones';
import { programarNotificacionGastoFijo, cancelarNotificacion, notificarGastosFijosRegistrados } from './notificaciones';
import { generarId } from '../utils/ids';

const KEY = STORAGE_KEYS.GASTOS_FIJOS;

// 'YYYY-MM' del mes actual en hora local. Se reutiliza fechaLocalHoy() (la
// única fuente de verdad de fechas del proyecto) en vez de reimplementar
// el cálculo de mes con new Date() a mano.
function mesActual() {
  return fechaLocalHoy().slice(0, 7);
}

function diaActual() {
  return Number(fechaLocalHoy().slice(8, 10));
}

function fechaVencimientoDelMes(gasto, mes = mesActual()) {
  return `${mes}-${String(gasto.diaMes).padStart(2, '0')}`;
}

async function leerTodos() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

const tipoDe = (g) => (g.tipo === 'INGRESO' ? 'INGRESO' : 'GASTO');

async function guardarTodos(lista) {
  await AsyncStorage.setItem(KEY, JSON.stringify(lista));
}

// Devuelve los gastos fijos con campos extra ya calculados (pagadoEsteMes,
// atrasado, diasHastaVencimiento), y ordenados por proximidad al
// vencimiento: primero los atrasados (más urgente), luego los que vencen
// pronto, y al final los que ya están pagados este mes.
// `tipo`: 'GASTO' (por defecto) o 'INGRESO'.
export async function obtenerGastosFijos(tipo = 'GASTO') {
  const lista = (await leerTodos()).filter((g) => tipoDe(g) === tipo);
  const mes = mesActual();
  const hoyDia = diaActual();

  const conEstado = lista.map((g) => {
    const pagadoEsteMes = !!g.pagos?.[mes]?.pagado;
    const diasHastaVencimiento = g.diaMes - hoyDia;
    const atrasado = !pagadoEsteMes && diasHastaVencimiento < 0;
    return { ...g, pagadoEsteMes, atrasado, diasHastaVencimiento };
  });

  return conEstado.sort((a, b) => {
    if (a.pagadoEsteMes !== b.pagadoEsteMes) return a.pagadoEsteMes ? 1 : -1;
    return a.diasHastaVencimiento - b.diasHastaVencimiento;
  });
}

export async function crearGastoFijo({ nombre, monto, diaMes, categoriaNombre, categoriaIcono, automatico = false, tipo = 'GASTO', cuenta = null }) {
  const lista = await leerTodos();
  const nuevo = {
    id: generarId('fijo-'),
    tipo: tipo === 'INGRESO' ? 'INGRESO' : 'GASTO',
    cuenta: cuenta || null, // ingresos: a qué cuenta llega (Cuenta, Efectivo…)
    nombre: nombre.trim(),
    monto: Number(monto) || 0,
    diaMes: Number(diaMes) || 1,
    categoriaNombre: categoriaNombre || null,
    categoriaIcono: categoriaIcono || null,
    automatico: !!automatico, // true: se registra solo el día de vencimiento
    pagos: {}, // { 'YYYY-MM': { pagado: true, transaccionId: '...' } }
    notificaciones: {}, // { 'YYYY-MM': notifId } — aviso de vencimiento pendiente
  };
  await guardarTodos([...lista, nuevo]);

  // Programa el aviso de este mes de una vez, sin esperar a que el usuario
  // vuelva a abrir la pantalla.
  await asegurarNotificacionesGastosFijos();

  return nuevo;
}

// Activa o desactiva "Registrar solo" en un gasto fijo existente.
export async function cambiarAutomatico(id, automatico) {
  const lista = await leerTodos();
  const gasto = lista.find((g) => g.id === id);
  if (!gasto) return;
  gasto.automatico = !!automatico;
  await guardarTodos(lista);
  if (automatico) await registrarGastosFijosAutomaticos();
}

// Registra los gastos fijos automáticos cuyo día de vencimiento ya llegó
// este mes y que aún no están pagados. Se llama al abrir la app. Devuelve
// la lista de los que se registraron y avisa con una notificación.
export async function registrarGastosFijosAutomaticos() {
  const lista = await leerTodos();
  const mes = mesActual();
  const hoyDia = diaActual();
  const registrados = [];
  for (const gasto of lista) {
    if (!gasto.automatico) continue;
    if (gasto.pagos?.[mes]?.pagado) continue;
    if (gasto.diaMes > hoyDia) continue;
    try {
      await marcarComoPagado(gasto.id);
      registrados.push(gasto);
    } catch (e) {
      console.log('No se pudo registrar el gasto fijo automático:', e.message);
    }
  }
  for (const tipo of ['GASTO', 'INGRESO']) {
    const delTipo = registrados.filter((g) => tipoDe(g) === tipo);
    if (delTipo.length) {
      try { await notificarGastosFijosRegistrados(delTipo, tipo); } catch {}
    }
  }
  return registrados;
}

export async function eliminarGastoFijo(id) {
  const lista = await leerTodos();
  const gasto = lista.find((g) => g.id === id);
  const mes = mesActual();
  if (gasto?.notificaciones?.[mes]) {
    await cancelarNotificacion(gasto.notificaciones[mes]);
  }
  await guardarTodos(lista.filter((g) => g.id !== id));
}

// Marca el gasto fijo como pagado ESTE mes y crea la transacción real
// correspondiente. `montoOverride`, si se pasa, es el monto real que el
// usuario confirmó al pagar (puede diferir del monto sugerido — útil para
// servicios variables como luz o agua) y además actualiza el "monto
// sugerido" del gasto fijo para la próxima vez.
export async function marcarComoPagado(id, montoOverride) {
  const lista = await leerTodos();
  const gasto = lista.find((g) => g.id === id);
  if (!gasto) throw new Error('Gasto fijo no encontrado');

  const mes = mesActual();
  const hayOverride = montoOverride != null && !isNaN(montoOverride) && Number(montoOverride) > 0;
  const montoFinal = hayOverride ? Number(montoOverride) : gasto.monto;
  const fechaVencimiento = fechaVencimientoDelMes(gasto, mes);

  const resultado = await crear(
    {
      monto: montoFinal,
      descripcion: gasto.nombre,
      tipo: tipoDe(gasto),
      fecha: fechaVencimiento,
      hora: horaLocalAhora(),
      ...(tipoDe(gasto) === 'INGRESO' ? { fuente: gasto.cuenta || 'Cuenta', metodoPago: gasto.cuenta || 'Cuenta' } : {}),
    },
    { nombre: gasto.categoriaNombre, icono: gasto.categoriaIcono }
  );

  if (hayOverride && Number(montoOverride) !== gasto.monto) {
    gasto.monto = Number(montoOverride);
  }

  gasto.pagos = { ...gasto.pagos, [mes]: { pagado: true, transaccionId: resultado.data.id } };

  // Ya no hace falta el aviso de vencimiento de este mes.
  if (gasto.notificaciones?.[mes]) {
    await cancelarNotificacion(gasto.notificaciones[mes]);
    const notifsSinEsteMes = { ...gasto.notificaciones };
    delete notifsSinEsteMes[mes];
    gasto.notificaciones = notifsSinEsteMes;
  }

  await guardarTodos(lista);
  return { ...gasto, pagadoEsteMes: true };
}

// Deshace el "pagado" de este mes Y borra la transacción que se había
// creado al marcarlo — para no dejar un registro huérfano si el usuario se
// equivocó al tocar el botón.
export async function desmarcarComoPagado(id) {
  const lista = await leerTodos();
  const gasto = lista.find((g) => g.id === id);
  if (!gasto) throw new Error('Gasto fijo no encontrado');

  const mes = mesActual();
  const registro = gasto.pagos?.[mes];
  if (registro?.transaccionId) {
    try {
      await eliminar(registro.transaccionId);
    } catch (e) {
      console.log('No se pudo borrar la transacción del gasto fijo:', e.message);
    }
  }

  const pagosSinEsteMes = { ...gasto.pagos };
  delete pagosSinEsteMes[mes];
  gasto.pagos = pagosSinEsteMes;
  await guardarTodos(lista);

  // Si el vencimiento de este mes no ha pasado todavía, vuelve a programar
  // el aviso (si ya pasó, asegurarNotificacionesGastosFijos lo dejará sin
  // aviso, ya que no tiene sentido notificar algo que ya venció).
  await asegurarNotificacionesGastosFijos();

  return { ...gasto, pagadoEsteMes: false };
}

// Recorre todos los gastos fijos y programa el aviso de vencimiento del mes
// actual para los que aún no lo tienen y siguen pendientes. Es idempotente:
// llamarla varias veces (ej. cada vez que se abre la pantalla) no duplica
// notificaciones. Pensada para llamarse silenciosamente al entrar a la
// pantalla de gastos fijos.
export async function asegurarNotificacionesGastosFijos() {
  const lista = await leerTodos();
  const mes = mesActual();
  let cambiado = false;

  for (const gasto of lista) {
    const yaPagado = !!gasto.pagos?.[mes]?.pagado;
    const yaTieneNotif = !!gasto.notificaciones?.[mes];
    if (yaPagado || yaTieneNotif) continue;

    const fechaVencimiento = fechaVencimientoDelMes(gasto, mes);
    try {
      const notifId = await programarNotificacionGastoFijo(gasto, fechaVencimiento);
      if (notifId) {
        gasto.notificaciones = { ...gasto.notificaciones, [mes]: notifId };
        cambiado = true;
      }
    } catch (e) {
      console.log('No se pudo programar notificación de gasto fijo:', e.message);
    }
  }

  if (cambiado) await guardarTodos(lista);
}