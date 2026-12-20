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

async function calcularPagosPendientesDelMes() {
  const mesActualStr = fechaLocalHoy().slice(0, 7);

  const fijos = await obtenerGastosFijos();
  const totalFijos = fijos
    .filter((g) => !g.pagadoEsteMes)
    .reduce((acc, g) => acc + Number(g.monto), 0);

  const recordatorios = await obtenerRecordatorios();
  const totalRecordatorios = recordatorios
    .filter((r) => !r.pagado && r.fecha?.startsWith(mesActualStr))
    .reduce((acc, r) => acc + Number(r.monto), 0);

  return totalFijos + totalRecordatorios;
}

// Suma el aporte mensual recomendado de TODAS las metas activas. Las metas
// ya cumplidas aportan 0 (su "restante" es 0).
async function calcularAhorroProgramadoDelMes() {
  const metas = await obtenerMetas();
  return metas.reduce((acc, meta) => acc + calcularAporteRecomendado(meta).aporteMensual, 0);
}

export async function calcularCuantoPuedoGastar(transaccionesYaCargadas) {
  const [disponible, pagosPendientes, ahorroProgramado] = await Promise.all([
    calcularBalanceActual(transaccionesYaCargadas),
    calcularPagosPendientesDelMes(),
    calcularAhorroProgramadoDelMes(),
  ]);

  const dias = diasRestantesDelMes();
  const disponibleParaGastar = disponible - pagosPendientes - ahorroProgramado;
  const gastoDiarioSugerido = dias > 0 ? disponibleParaGastar / dias : disponibleParaGastar;

  return {
    disponible,
    pagosPendientes,
    ahorroProgramado,
    diasRestantesMes: dias,
    disponibleParaGastar,
    gastoDiarioSugerido,
  };
}

// Simula el impacto de un gasto nuevo sobre el límite diario, sin
// guardar nada — pensado para un futuro aviso suave en
// AgregarTransaccionScreen ("esta compra baja tu límite diario de $X a $Y").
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