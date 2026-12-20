// Recomendaciones financieras simples, calculadas en el celular con los
// datos del propio usuario (sin internet, sin IA). Dos cosas:
//
//  1. Sugerencia de fondo de emergencia: cuánto convendría tener ahorrado
//     para un imprevisto (MESES_FONDO_EMERGENCIA meses de gastos), y una
//     meta lista para crear con un toque. La usa MetaAhorro.js.
//  2. Consejos de la semana: reglas que comparan tus gastos recientes con
//     tu propio promedio y te dicen algo útil. Los usa ConsejoSemana.js.
//
// Son orientaciones de presupuesto, no asesoría de inversión.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { listar } from './offlineTransacciones';
import { obtenerGastosFijos } from './gastosFijos';
import { obtenerMetas } from './metas';
import { calcularAporteRecomendado } from './metasCalculo';
import { formatearFechaLocal, fechaLocalConOffset } from '../utils/fechas';
import { formatearDinero } from '../utils/moneda';

const USUARIO_ID = 1;

export const MESES_FONDO_EMERGENCIA = 3;
// Plazo sugerido para juntar el fondo de emergencia.
const MESES_PLAZO_FONDO = 12;
// Por debajo de este monto una categoría no se compara (evita "subió 300%"
// por pasar de $3.000 a $12.000).
const MONTO_MINIMO_RELEVANTE = 20000;
const PCT_SUBIDA_ALERTA = 30;
const PCT_BAJADA_FELICITAR = 25;

// En la moneda elegida en Ajustes (ver utils/moneda.js).
const formato = (n) => formatearDinero(n);
const esGasto = (t) => t.tipo === 'GASTO';

function redondearArriba(n, paso = 10000) {
  return Math.ceil(n / paso) * paso;
}

// ---------- Fondo de emergencia ----------

// Gasto mensual típico: el mayor entre la suma de tus gastos fijos y el
// promedio de gasto de los últimos 3 meses COMPLETOS que tengan registros.
// Se usa el mayor para no quedarse corto si solo tienes algunos fijos
// anotados, o si apenas empezaste a registrar gastos.
export function calcularGastoMensualBase(transacciones, gastosFijos, hoy = new Date()) {
  const totalFijos = (gastosFijos || []).reduce((acc, g) => acc + (Number(g.monto) || 0), 0);

  const totalesMes = [];
  for (let i = 1; i <= 3; i++) {
    const mes = formatearFechaLocal(new Date(hoy.getFullYear(), hoy.getMonth() - i, 1)).slice(0, 7);
    const total = transacciones
      .filter((t) => esGasto(t) && t.fecha?.startsWith(mes))
      .reduce((acc, t) => acc + (Number(t.monto) || 0), 0);
    if (total > 0) totalesMes.push(total);
  }
  const promedio = totalesMes.length
    ? totalesMes.reduce((a, b) => a + b, 0) / totalesMes.length
    : 0;

  const base = Math.max(totalFijos, promedio);
  const fuente = base === 0 ? null : promedio >= totalFijos ? 'promedio' : 'fijos';
  return { base, fuente, totalFijos, promedio, mesesConDatos: totalesMes.length };
}

function tieneFondoEmergencia(metas) {
  return metas.some((m) => m.tipo === 'emergencia' || /emergencia/i.test(m.nombre || ''));
}

// Función pura: devuelve la sugerencia o null si no aplica.
export function armarSugerenciaFondo({ transacciones, gastosFijos, metas, descartado, hoy = new Date() }) {
  if (descartado || tieneFondoEmergencia(metas)) return null;
  const { base, fuente } = calcularGastoMensualBase(transacciones, gastosFijos, hoy);
  if (base <= 0) return null;

  const monto = redondearArriba(base * MESES_FONDO_EMERGENCIA);
  const limite = new Date(hoy.getFullYear(), hoy.getMonth() + MESES_PLAZO_FONDO, hoy.getDate());
  return {
    monto,
    gastoMensual: base,
    fuente,
    meses: MESES_FONDO_EMERGENCIA,
    plazoMeses: MESES_PLAZO_FONDO,
    aporteMensual: monto / MESES_PLAZO_FONDO,
    fechaLimite: formatearFechaLocal(limite),
  };
}

export async function sugerirFondoEmergencia(transaccionesYaCargadas) {
  const [transacciones, gastosFijos, metas, descartado] = await Promise.all([
    transaccionesYaCargadas ?? listar(USUARIO_ID).then((r) => r.data),
    obtenerGastosFijos(),
    obtenerMetas(),
    AsyncStorage.getItem(STORAGE_KEYS.FONDO_EMERGENCIA_DESCARTADO),
  ]);
  return armarSugerenciaFondo({ transacciones, gastosFijos, metas, descartado: descartado === 'true' });
}

export async function descartarSugerenciaFondo() {
  await AsyncStorage.setItem(STORAGE_KEYS.FONDO_EMERGENCIA_DESCARTADO, 'true');
}

// ---------- Consejos de la semana ----------

// Total por categoría de los gastos con fecha entre `desde` y `hasta`
// (ambas incluidas, formato YYYY-MM-DD).
function gastoPorCategoria(transacciones, desde, hasta) {
  const totales = {};
  transacciones.forEach((t) => {
    if (!esGasto(t) || !t.fecha || t.fecha < desde || t.fecha > hasta) return;
    const cat = t.categoria?.nombre || 'Sin categoría';
    totales[cat] = (totales[cat] || 0) + (Number(t.monto) || 0);
  });
  return totales;
}

const CONSEJOS_GENERALES = [
  { titulo: 'Págate a ti primero', texto: 'Apenas recibas tu ingreso, aparta lo de tus metas antes de empezar a gastar. Lo que no ves, no lo gastas.' },
  { titulo: 'La regla de las 24 horas', texto: 'Si una compra no estaba planeada, espera un día antes de hacerla. Muchas ganas de comprar se pasan solas.' },
  { titulo: 'Revisa tus suscripciones', texto: 'Mira tus cobros mensuales y cancela las suscripciones que ya no usas. Son gastos pequeños que se repiten cada mes.' },
  { titulo: 'Anota todo, aunque sea poco', texto: 'Los gastos pequeños son los que más se escapan. Registrarlos todos te muestra a dónde se va tu plata de verdad.' },
  { titulo: 'Ponle nombre a tu ahorro', texto: 'Es más fácil ahorrar para "Viaje a Cartagena" que "para ahorrar". Crea una meta con nombre y fecha.' },
  { titulo: 'Deudas: primero la más cara', texto: 'Si tienes varias deudas, paga el mínimo en todas y lo que sobre ponlo en la que cobra más interés.' },
];

function semanaDelAno(hoy) {
  const inicio = new Date(hoy.getFullYear(), 0, 1);
  return Math.floor((hoy - inicio) / (7 * 86400000));
}

// Función pura: arma la lista de consejos ordenada de más a menos
// importante. Siempre devuelve al menos uno (un consejo general).
export function generarConsejos({ transacciones, metas = [], sugerenciaFondo = null, hoy = new Date() }) {
  const consejos = [];

  // Semana actual = últimos 7 días (hoy incluido). Se compara con el
  // promedio semanal de las 4 semanas anteriores.
  const hoyStr = formatearFechaLocal(hoy);
  const actual = gastoPorCategoria(transacciones, fechaLocalConOffset(-6, hoy), hoyStr);
  const previas = gastoPorCategoria(transacciones, fechaLocalConOffset(-34, hoy), fechaLocalConOffset(-7, hoy));

  const comparaciones = Object.keys({ ...actual, ...previas }).map((categoria) => {
    const gastoSemana = actual[categoria] || 0;
    const promedioSemanal = (previas[categoria] || 0) / 4;
    return { categoria, gastoSemana, promedioSemanal, diferencia: gastoSemana - promedioSemanal };
  });

  // 1. Categoría que más subió.
  const subida = comparaciones
    .filter((c) => c.gastoSemana >= MONTO_MINIMO_RELEVANTE && c.promedioSemanal > 0
      && (c.diferencia / c.promedioSemanal) * 100 >= PCT_SUBIDA_ALERTA)
    .sort((a, b) => b.diferencia - a.diferencia)[0];
  if (subida) {
    const pct = Math.round((subida.diferencia / subida.promedioSemanal) * 100);
    consejos.push({
      id: `subida-${subida.categoria}`,
      tono: 'alerta',
      icono: 'trending-up',
      titulo: `Ojo con ${subida.categoria}`,
      texto: `En los últimos 7 días llevas ${formato(subida.gastoSemana)} en ${subida.categoria}, `
        + `${pct}% más que tu semana normal (${formato(subida.promedioSemanal)}).`,
    });
  }

  // 2. Este mes gastas más de lo que entra.
  const mes = hoyStr.slice(0, 7);
  let ingresosMes = 0, gastosMes = 0;
  transacciones.forEach((t) => {
    if (!t.fecha?.startsWith(mes)) return;
    if (esGasto(t)) gastosMes += Number(t.monto) || 0;
    else ingresosMes += Number(t.monto) || 0;
  });
  if (ingresosMes > 0 && gastosMes > ingresosMes) {
    consejos.push({
      id: 'gastos-sobre-ingresos',
      tono: 'alerta',
      icono: 'alert-circle',
      titulo: 'Este mes sale más de lo que entra',
      texto: `Llevas ${formato(gastosMes)} en gastos y ${formato(ingresosMes)} en ingresos. `
        + `Te pasaste por ${formato(gastosMes - ingresosMes)}; intenta frenar los gastos que no sean necesarios.`,
    });
  }

  // 3. Aún no hay fondo de emergencia.
  if (sugerenciaFondo) {
    consejos.push({
      id: 'fondo-emergencia',
      tono: 'info',
      icono: 'shield',
      titulo: 'Arma tu fondo de emergencia',
      texto: `Con ${formato(sugerenciaFondo.monto)} (${sugerenciaFondo.meses} meses de gastos) estarías cubierto `
        + `ante un imprevisto. Son ${formato(Math.ceil(sugerenciaFondo.aporteMensual))} al mes durante un año.`,
      accion: { tipo: 'irMetas', texto: 'Ver en Metas' },
    });
  }

  // 4. Categoría que más bajó: felicitar y proponer moverlo a una meta.
  const bajada = comparaciones
    .filter((c) => c.promedioSemanal >= MONTO_MINIMO_RELEVANTE
      && ((-c.diferencia) / c.promedioSemanal) * 100 >= PCT_BAJADA_FELICITAR)
    .sort((a, b) => a.diferencia - b.diferencia)[0];
  if (bajada) {
    const ahorro = -bajada.diferencia;
    const metaActiva = metas.find((m) => calcularAporteRecomendado(m).restante > 0);
    consejos.push({
      id: `bajada-${bajada.categoria}`,
      tono: 'bien',
      icono: 'thumbs-up',
      titulo: `¡Bien en ${bajada.categoria}!`,
      texto: `En los últimos 7 días gastaste ${formato(ahorro)} menos que lo normal en ${bajada.categoria}.`
        + (metaActiva ? ` ¿Por qué no lo aportas a tu meta "${metaActiva.nombre}"?` : ''),
      ...(metaActiva ? { accion: { tipo: 'irMetas', texto: 'Ir a Metas' } } : {}),
    });
  }

  // 5. Consejo general, distinto cada semana. Siempre está, al final.
  const general = CONSEJOS_GENERALES[semanaDelAno(hoy) % CONSEJOS_GENERALES.length];
  consejos.push({ id: 'general', tono: 'info', icono: 'book-open', ...general });

  return consejos;
}

export async function obtenerConsejos(transaccionesYaCargadas) {
  const transacciones = transaccionesYaCargadas ?? (await listar(USUARIO_ID)).data;
  const [metas, sugerenciaFondo] = await Promise.all([
    obtenerMetas(),
    sugerirFondoEmergencia(transacciones),
  ]);
  return generarConsejos({ transacciones, metas, sugerenciaFondo });
}
