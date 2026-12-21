import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { calcularDatosWidget } from '../utils/widgetData';
import { formatearDinero as formatear } from '../utils/moneda';
import { obtenerDb } from './db';
import { formatearFechaLocal } from '../utils/fechas';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    // shouldShowAlert está obsoleto; ahora se separa en banner y lista.
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function pedirPermisoNotificaciones() {
  if (!Device.isDevice) return false;
  const { status: existente } = await Notifications.getPermissionsAsync();
  let final = existente;
  if (existente !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    final = status;
  }
  if (Platform.OS === 'android') {
    // En Expo Go (SDK 58) el módulo nativo rechaza esta llamada con un
    // NullPointerException. Si falla, se sigue sin el canal: el permiso ya
    // quedó resuelto arriba y el arranque de la app no debe romperse por esto.
    try {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Recordatorios',
        importance: Notifications.AndroidImportance.HIGH,
      });
    } catch (e) {
      console.warn('No se pudo crear el canal de notificaciones "Recordatorios":', e?.message ?? e);
    }
  }
  return final === 'granted';
}

export async function programarNotificacionRecordatorio(recordatorio) {
  const fecha = new Date(recordatorio.fecha + 'T09:00:00');
  if (fecha <= new Date()) return null;

  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Recordatorio de pago',
      body: `Hoy debes pagar: ${recordatorio.descripcion} (${formatear(Number(recordatorio.monto))})`,
    },
    trigger: fecha,
  });
  return id;
}




export async function notificarPagoDetectado(pago) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Detectamos un pago',
      body: `${pago.banco}: ${formatear(Number(pago.monto))}${pago.descripcion ? ' en ' + pago.descripcion : ''}. Toca para confirmarlo.`,
    },
    trigger: null,
  });
}

// Aviso para un gasto fijo (arriendo, streaming, etc.) que aún no se ha
// marcado como pagado este mes. Intenta avisar 2 días antes de la fecha
// de vencimiento; si ya pasó ese punto pero el día de vencimiento en sí
// todavía no llegó, avisa ese mismo día en la mañana. Si el vencimiento
// ya pasó por completo, no programa nada (evita notificaciones "del pasado").
export async function programarNotificacionGastoFijo(gastoFijo, fechaVencimientoStr) {
  const vencimiento = new Date(fechaVencimientoStr + 'T09:00:00');
  const aviso = new Date(vencimiento);
  aviso.setDate(aviso.getDate() - 2);

  const ahora = new Date();
  const disparoEn = aviso > ahora ? aviso : vencimiento;
  if (disparoEn <= ahora) return null;

  const esAvisoPrevio = disparoEn.getTime() === aviso.getTime();
  const esIngreso = gastoFijo.tipo === 'INGRESO';
  // Los ingresos automáticos se registran solos: no hace falta recordarlos.
  if (esIngreso && gastoFijo.automatico) return null;

  const monto = formatear(Number(gastoFijo.monto));
  const content = esIngreso
    ? {
        title: esAvisoPrevio ? `En 2 días te llega ${gastoFijo.nombre}` : `Hoy te llega ${gastoFijo.nombre}`,
        body: `${monto}. Cuando lo recibas, márcalo en Ingresos fijos.`,
      }
    : {
        title: esAvisoPrevio ? 'Gasto fijo próximo a vencer' : 'Gasto fijo vence hoy',
        body: `${gastoFijo.nombre}: ${monto}${esAvisoPrevio ? ' vence en 2 días' : ' — no lo olvides'}`,
      };

  const id = await Notifications.scheduleNotificationAsync({
    content,
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: disparoEn },
  });
  return id;
}

// Recordatorio diario de gastos ------------------------------------------
//
// Un aviso a la hora elegida ("¿Registraste tus gastos de hoy?") que solo
// llega los días en que no se ha registrado ningún movimiento. Un disparador
// diario repetido no permite saltarse un día, así que se programan avisos
// sueltos para los próximos días y se reprograman al abrir la app y al
// guardar un movimiento: si hoy ya hay movimientos, el de hoy se quita.
const PREFIJO_RECORDATORIO_GASTO = 'recordatorio-gasto-';
const DIAS_PROGRAMADOS = 7;
export const HORA_RECORDATORIO_DEFECTO = 20;

const MENSAJES_RECORDATORIO = [
  '¿Hiciste algún gasto hoy? Anótalo en 5 segundos.',
  'Hoy no has registrado nada. ¿Compraste algo?',
  'Un café, un taxi, un domicilio… ¿algo que anotar hoy?',
  'Mantén tus cuentas al día: registra lo que gastaste hoy.',
];

export async function obtenerConfigRecordatorioGasto() {
  const [activo, hora] = await Promise.all([
    AsyncStorage.getItem(STORAGE_KEYS.RECORDATORIO_GASTO_ACTIVO),
    AsyncStorage.getItem(STORAGE_KEYS.RECORDATORIO_GASTO_HORA),
  ]);
  const h = Number(hora);
  return {
    activo: activo !== 'false',
    hora: hora !== null && Number.isInteger(h) && h >= 0 && h <= 23 ? h : HORA_RECORDATORIO_DEFECTO,
  };
}

async function cancelarRecordatoriosGasto() {
  const programadas = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    programadas
      .filter((n) => n.identifier?.startsWith(PREFIJO_RECORDATORIO_GASTO))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
  );
}

// registrosHoy: cuántos movimientos hay hoy. Si no se pasa, se calcula.
export async function sincronizarRecordatorioGasto(registrosHoy) {
  try {
    await cancelarRecordatoriosGasto();
    const { activo, hora } = await obtenerConfigRecordatorioGasto();
    if (!activo) return;

    if (registrosHoy === undefined) {
      const info = await calcularDatosWidget();
      registrosHoy = info?.registrosHoy || 0;
    }

    const ahora = new Date();
    for (let i = 0; i < DIAS_PROGRAMADOS; i++) {
      const fecha = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + i, hora, 0, 0);
      if (fecha <= ahora) continue;
      if (i === 0 && registrosHoy > 0) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: `${PREFIJO_RECORDATORIO_GASTO}${i}`,
        content: {
          title: 'Cero',
          body: MENSAJES_RECORDATORIO[fecha.getDate() % MENSAJES_RECORDATORIO.length],
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fecha },
      });
    }
  } catch (e) {
    console.log('No se pudo programar el recordatorio de gastos:', e.message);
  }
  // El resumen del domingo se recalcula en los mismos momentos.
  await programarResumenSemanal();
}

// Resumen del domingo ----------------------------------------------------
//
// Llega el domingo a las 7 p. m. con lo gastado de lunes a domingo, la
// comparación con la semana anterior y la categoría con más gasto. El texto
// se arma al programarla; como se reprograma al abrir la app y con cada
// movimiento guardado, el domingo en la tarde ya trae los datos de la semana.
const ID_RESUMEN_SEMANAL = 'resumen-semanal';
const HORA_RESUMEN = 19;

export async function estaActivoResumenSemanal() {
  return (await AsyncStorage.getItem(STORAGE_KEYS.RESUMEN_SEMANAL_ACTIVO)) !== 'false';
}

export async function guardarResumenSemanalActivo(activo) {
  if (activo && !(await pedirPermisoNotificaciones())) return false;
  await AsyncStorage.setItem(STORAGE_KEYS.RESUMEN_SEMANAL_ACTIVO, activo ? 'true' : 'false');
  await programarResumenSemanal();
  return true;
}

async function totalesSemana(db, lunes, domingo) {
  const fila = await db.getFirstAsync(
    `SELECT COALESCE(SUM(monto), 0) as total, COUNT(*) as cantidad
     FROM transacciones WHERE tipo = 'GASTO' AND fecha >= ? AND fecha <= ?`,
    [formatearFechaLocal(lunes), formatearFechaLocal(domingo)]
  );
  return { total: Math.abs(Number(fila?.total) || 0), cantidad: fila?.cantidad || 0 };
}

export async function programarResumenSemanal() {
  try {
    await Notifications.cancelScheduledNotificationAsync(ID_RESUMEN_SEMANAL).catch(() => {});
    if (!(await estaActivoResumenSemanal())) return;

    // Próximo domingo a las 7 p. m. (hoy si es domingo y aún no son las 7).
    const ahora = new Date();
    const domingo = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + ((7 - ahora.getDay()) % 7), HORA_RESUMEN, 0, 0);
    if (domingo <= ahora) domingo.setDate(domingo.getDate() + 7);
    const lunes = new Date(domingo.getFullYear(), domingo.getMonth(), domingo.getDate() - 6);
    const lunesAnterior = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() - 7);
    const domingoAnterior = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() - 1);

    const db = await obtenerDb();
    const semana = await totalesSemana(db, lunes, domingo);
    const anterior = await totalesSemana(db, lunesAnterior, domingoAnterior);

    let cuerpo;
    if (semana.cantidad === 0) {
      cuerpo = 'Esta semana no registraste gastos. Si gastaste algo, anótalo para no perder la cuenta.';
    } else {
      const top = await db.getFirstAsync(
        `SELECT categoria_nombre as nombre, SUM(ABS(monto)) as total FROM transacciones
         WHERE tipo = 'GASTO' AND fecha >= ? AND fecha <= ?
         GROUP BY categoria_nombre ORDER BY total DESC LIMIT 1`,
        [formatearFechaLocal(lunes), formatearFechaLocal(domingo)]
      );
      cuerpo = `Gastaste ${formatear(semana.total)} en ${semana.cantidad} movimiento(s).`;
      if (anterior.total > 0) {
        const pct = Math.round(((semana.total - anterior.total) / anterior.total) * 100);
        if (pct !== 0) cuerpo += ` ${Math.abs(pct)}% ${pct < 0 ? 'menos' : 'más'} que la semana pasada.`;
        else cuerpo += ' Igual que la semana pasada.';
      }
      if (top?.nombre) cuerpo += ` Lo que más pesó: ${top.nombre}.`;
    }

    await Notifications.scheduleNotificationAsync({
      identifier: ID_RESUMEN_SEMANAL,
      content: { title: 'Tu semana en Cero', body: cuerpo },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: domingo },
    });
  } catch (e) {
    console.log('No se pudo programar el resumen semanal:', e.message);
  }
}

export async function guardarConfigRecordatorioGasto({ activo, hora }) {
  if (activo !== undefined) {
    if (activo && !(await pedirPermisoNotificaciones())) return false;
    await AsyncStorage.setItem(STORAGE_KEYS.RECORDATORIO_GASTO_ACTIVO, activo ? 'true' : 'false');
  }
  if (hora !== undefined) {
    await AsyncStorage.setItem(STORAGE_KEYS.RECORDATORIO_GASTO_HORA, String(hora));
  }
  await sincronizarRecordatorioGasto();
  return true;
}

// Aviso inmediato cuando la app registró sola uno o más gastos fijos.
export async function notificarGastosFijosRegistrados(gastos, tipo = 'GASTO') {
  const total = gastos.reduce((s, g) => s + (Number(g.monto) || 0), 0);
  const ingreso = tipo === 'INGRESO';
  const pantalla = ingreso ? 'Ingresos fijos' : 'Gastos fijos';
  const cuerpo = gastos.length === 1
    ? `${gastos[0].nombre}: ${formatear(Number(gastos[0].monto))}. ${ingreso ? 'Si no te llegó' : 'Si no lo pagaste'}, puedes deshacerlo en ${pantalla}.`
    : `${gastos.map((g) => g.nombre).join(', ')} (${formatear(total)} en total). Puedes deshacerlos en ${pantalla}.`;
  const titulo = ingreso
    ? (gastos.length === 1 ? 'Ingreso fijo registrado' : 'Ingresos fijos registrados')
    : (gastos.length === 1 ? 'Gasto fijo registrado' : 'Gastos fijos registrados');
  await Notifications.scheduleNotificationAsync({
    content: { title: titulo, body: cuerpo },
    trigger: null,
  });
}

export async function cancelarNotificacion(notifId) {
  if (!notifId) return;
  await Notifications.cancelScheduledNotificationAsync(notifId);
}

// Notificación permanente "Gastado hoy" ---------------------------------
//
// Aviso fijo (no se puede deslizar para cerrar, como el de una llamada o
// música en curso) en la barra de notificaciones con el total gastado hoy.
// Se actualiza sola:
//  - Al guardar una transacción (AgregarTransaccionScreen).
//  - Cada ~30 min en segundo plano, reutilizando el mismo ciclo que ya
//    despierta el widget de pantalla de inicio (widget-task-handler.js) —
//    así no hace falta registrar una tarea en segundo plano aparte.
//  - Al abrir la app (App.js).
//
// Usa un identificador fijo: programar de nuevo con el mismo id
// reemplaza el contenido en vez de apilar notificaciones repetidas.
const ID_NOTIFICACION_PERMANENTE = 'gastado-hoy-permanente';

export async function estaActivaNotificacionPermanente() {
  const v = await AsyncStorage.getItem(STORAGE_KEYS.NOTIFICACION_PERMANENTE_ACTIVA);
  return v === 'true';
}

async function asegurarCanalPermanente() {
  // Importancia LOW: se actualiza en silencio, sin sonido ni vibración
  // cada vez que cambia el monto — solo queda fija en la barra.
  await Notifications.setNotificationChannelAsync('gastado-hoy', {
    name: 'Gastado hoy (permanente)',
    importance: Notifications.AndroidImportance.LOW,
  });
}

export async function actualizarNotificacionPermanente(info) {
  if (Platform.OS !== 'android') return;
  const activa = await estaActivaNotificacionPermanente();
  if (!activa) return;

  try {
    await asegurarCanalPermanente();
    const monto = Math.round(Math.abs(Number(info?.total) || 0));
    const montoFormateado = formatear(monto);

    await Notifications.scheduleNotificationAsync({
      identifier: ID_NOTIFICACION_PERMANENTE,
      content: {
        title: 'Gastado hoy',
        body: `${montoFormateado} en ${info?.registrosHoy || 0} movimiento(s). Toca para ver el detalle.`,
        sticky: true,
        autoDismiss: false,
        channelId: 'gastado-hoy',
      },
      trigger: null,
    });
  } catch (e) {
    console.log('No se pudo actualizar la notificación permanente:', e.message);
  }
}

export async function activarNotificacionPermanente() {
  const permiso = await pedirPermisoNotificaciones();
  if (!permiso) return false;
  await AsyncStorage.setItem(STORAGE_KEYS.NOTIFICACION_PERMANENTE_ACTIVA, 'true');
  const info = await calcularDatosWidget();
  await actualizarNotificacionPermanente(info);
  return true;
}

export async function desactivarNotificacionPermanente() {
  await AsyncStorage.setItem(STORAGE_KEYS.NOTIFICACION_PERMANENTE_ACTIVA, 'false');
  try {
    await Notifications.dismissNotificationAsync(ID_NOTIFICACION_PERMANENTE);
  } catch (e) {
    // Puede fallar si ya no estaba visible; no es un error real.
  }
}