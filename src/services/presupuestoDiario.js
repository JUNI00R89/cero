// "¿Cuánto puedo gastar hoy?" — el número que resume todo lo demás.
//
// Junta datos que ya vive en la app (balance real, gastos fijos
// pendientes, recordatorios de este mes, meta de ahorro) en una sola
// cifra: cuánto te queda disponible para gastar por día, sin comprometer
// lo que ya debes pagar ni lo que quieres ahorrar.
//
// Es matemática simple sobre datos locales — no usa ningún servicio de
// IA ni conexión a internet.
import { listar } from './offlineTransacciones';
import { obtenerGastosFijos } from './gastosFijos';
import { obtenerRecordatorios } from './recordatorios';
import { obtenerMetas } from './metas';
import { calcularAporteRecomendado } from './metasCalculo';
import { fechaLocalHoy } from '../utils/fechas';

const USUARIO_ID = 1;

function diasRestantesDelMes() {
  const hoy = new Date();
  const ultimoDiaMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
  // +1 para incluir el día de hoy (si hoy es el último día del mes,
  // "quedan" 1 día — hoy mismo — no 0).
  return ultimoDiaMes - hoy.getDate() + 1;
}

async function calcularBalanceActual(transaccionesYaCargadas) {
  const data = transaccionesYaCargadas ?? (await listar(USUARIO_ID)).data;
  let ingresos = 0, gastos = 0;
  data.forEach((t) => {
    if (t.tipo === 'GASTO') gastos += Number(t.monto) || 0;
    else ingresos += Number(t.monto) || 0;
  });
  return ingresos - gastos;
}

// Quita tildes, mayúsculas y espacios de más para comparar nombres:
// "Netflix ", "netflix" y "NETFLÍX" cuentan como el mismo.
function normalizarNombre(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// ¿Este recordatorio del calendario es el mismo pago que este gasto fijo?
// Es fácil anotar un pago dos veces (como gasto fijo y como recordatorio)
// y entonces "Puedes gastar hoy" lo descontaba doble. Se consideran el
// mismo si tienen el mismo monto y además el mismo nombre (o uno contiene
// al otro: "Netflix" y "Pago Netflix") o caen el mismo día del mes.
export function esElMismoPago(recordatorio, fijo) {
  if (Number(recordatorio.monto) !== Number(fijo.monto)) return false;

  const nombreR = normalizarNombre(recordatorio.descripcion);
  const nombreF = normalizarNombre(fijo.nombre);
  const mismoNombre =
    nombreR.length > 0 &&
    nombreF.length > 0 &&
    (nombreR.includes(nombreF) || nombreF.includes(nombreR));

  const diaRecordatorio = Number(String(recordatorio.fecha ?? '').slice(8, 10));
  const mismoDia = diaRecordatorio > 0 && diaRecordatorio === Number(fijo.diaMes);

  return mismoNombre || mismoDia;
}

// Suma lo que falta pagar este mes. Pura (sin AsyncStorage) para poder
// probarla con datos de ejemplo.
//  - Gastos fijos: los que no están marcados como pagados este mes.
//  - Recordatorios: los de este mes sin pagar, EXCEPTO los que son el
//    mismo pago que un gasto fijo. Ese pago ya lo maneja el gasto fijo:
//    si está pendiente se cuenta una vez allí, y si ya se pagó, su
//    transacción ya bajó el balance; contarlo otra vez lo restaría doble.
export function sumarPagosPendientes(fijos, recordatorios, mesActualStr) {
  const totalFijos = fijos
    .filter((g) => !g.pagadoEsteMes)
    .reduce((acc, g) => acc + Number(g.monto), 0);

  const totalRecordatorios = recordatorios
    .filter((r) => !r.pagado && r.fecha?.startsWith(mesActualStr))
    .filter((r) => !fijos.some((g) => esElMismoPago(r, g)))
    .reduce((acc, r) => acc + Number(r.monto), 0);

  return totalFijos + totalRecordatorios;
}

async function calcularPagosPendientesDelMes() {
  const [fijos, recordatorios] = await Promise.all([
    obtenerGastosFijos(),
    obtenerRecordatorios(),
  ]);
  return sumarPagosPendientes(fijos, recordatorios, fechaLocalHoy().slice(0, 7));
}

// Dos números de las metas:
//  - apartado: lo que ya aportaste a tus metas. Los aportes no son
//    transacciones, así que esa plata sigue dentro del balance; si no se
//    resta, la app la ofrecería como "disponible para gastar". Se cuentan
//    también las metas cumplidas (un fondo de emergencia completo no es
//    plata para gastar); al borrar la meta, esa plata vuelve a estar libre.
//  - ahorroProgramado: el aporte mensual recomendado de las metas activas
//    (las cumplidas aportan 0 porque su "restante" es 0).
async function calcularMetas() {
  const metas = await obtenerMetas();
  let apartado = 0, ahorroProgramado = 0;
  metas.forEach((meta) => {
    const c = calcularAporteRecomendado(meta);
    apartado += c.ahorrado;
    ahorroProgramado += c.aporteMensual;
  });
  return { apartado, ahorroProgramado };
}

export async function calcularCuantoPuedoGastar(transaccionesYaCargadas) {
  const [disponible, pagosPendientes, { apartado: apartadoEnMetas, ahorroProgramado }] = await Promise.all([
    calcularBalanceActual(transaccionesYaCargadas),
    calcularPagosPendientesDelMes(),
    calcularMetas(),
  ]);

  const dias = diasRestantesDelMes();
  const disponibleParaGastar = disponible - apartadoEnMetas - pagosPendientes - ahorroProgramado;
  const gastoDiarioSugerido = dias > 0 ? disponibleParaGastar / dias : disponibleParaGastar;

  return {
    disponible,
    apartadoEnMetas,
    pagosPendientes,
    ahorroProgramado,
    diasRestantesMes: dias,
    disponibleParaGastar,
    gastoDiarioSugerido,
  };
}

// Simula el impacto de un gasto nuevo sobre el límite diario, sin
// guardar nada. Lo usa el aviso de AgregarTransaccionScreen ("esta compra
// baja tu límite diario de $X a $Y"), que aparece solo cuando la compra
// consume al menos medio día de presupuesto.
export function simularImpacto(datosActuales, montoNuevoGasto) {
  const monto = Number(montoNuevoGasto) || 0;
  const dias = Math.max(datosActuales.diasRestantesMes, 1);
  const nuevoDisponible = datosActuales.disponibleParaGastar - monto;
  const nuevoGastoDiario = nuevoDisponible / dias;
  const diasQueConsume = datosActuales.gastoDiarioSugerido > 0
    ? monto / datosActuales.gastoDiarioSugerido
    : 0;

  return {
    limiteAnterior: datosActuales.gastoDiarioSugerido,
    limiteNuevo: nuevoGastoDiario,
    diasQueConsume,
  };
}