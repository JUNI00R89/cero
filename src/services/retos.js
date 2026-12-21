// Retos de ahorro: desafíos cortos que se evalúan solos con los movimientos
// registrados (excepto el de las 52 semanas, que el usuario va marcando).
//
// Cada reto guardado: { id, tipo, inicio: 'YYYY-MM-DD', limite?, semanasHechas?,
// cerrado?: true } — `cerrado` lo pone el usuario al descartar uno terminado.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { UMBRAL_GASTO_HORMIGA } from '../constants/gastoHormiga';
import { obtenerDb } from './db';
import { fechaLocalHoy, formatearFechaLocal } from '../utils/fechas';
import { generarId } from '../utils/ids';

export const BASE_52_SEMANAS = 1000; // COP: semana 1 = 1.000, semana 2 = 2.000…

export const TIPOS_RETO = [
  {
    tipo: 'sin_hormiga', titulo: '7 días sin gastos hormiga', icono: 'coffee', color: '#EF9F27',
    desc: 'Una semana sin compras pequeñas: cafés, snacks, antojos.',
  },
  {
    tipo: 'dias_sin_gastar', titulo: '3 días sin gastar', icono: 'pause-circle', color: '#378ADD',
    desc: 'En los próximos 7 días, logra 3 días sin ningún gasto.',
  },
  {
    tipo: 'menos_que_semana', titulo: 'Gasta menos que la semana pasada', icono: 'trending-down', color: '#1D9E75',
    desc: 'En 7 días, no pases de lo que gastaste los 7 días anteriores.',
  },
  {
    tipo: '52_semanas', titulo: 'Reto de las 52 semanas', icono: 'calendar', color: '#D4537E',
    desc: 'Cada semana ahorras un poco más: 1.000, 2.000, 3.000… y al final del año suma 1.378.000.',
  },
];

// ---- Fechas como texto 'YYYY-MM-DD' ------------------------------------

export function sumarDias(fecha, dias) {
  const [a, m, d] = fecha.split('-').map(Number);
  return formatearFechaLocal(new Date(a, m - 1, d + dias));
}

export function diasEntre(desde, hasta) {
  const [a1, m1, d1] = desde.split('-').map(Number);
  const [a2, m2, d2] = hasta.split('-').map(Number);
  return Math.round((new Date(a2, m2 - 1, d2) - new Date(a1, m1 - 1, d1)) / 86400000);
}

function sumaGastos(gastos, desde, hasta) {
  return gastos
    .filter((g) => g.fecha >= desde && g.fecha <= hasta)
    .reduce((s, g) => s + Math.abs(Number(g.monto) || 0), 0);
}

// ---- Evaluación (pura: recibe los gastos, no toca la base de datos) -----
//
// gastos: [{ fecha: 'YYYY-MM-DD', monto }] solo de tipo GASTO.
// Devuelve { estado: 'activo' | 'logrado' | 'fallido', progreso: 0..1, detalle }.
// `detalle` trae números; el texto lo arma la pantalla (por la moneda).
export function evaluarReto(reto, gastos, hoy) {
  const inicio = reto.inicio;
  const fin = sumarDias(inicio, 6);
  const hastaHoy = hoy < fin ? hoy : fin;
  const dia = Math.min(diasEntre(inicio, hoy) + 1, 7);

  switch (reto.tipo) {
    case 'sin_hormiga': {
      const hormigas = gastos.filter(
        (g) => g.fecha >= inicio && g.fecha <= hastaHoy && Math.abs(Number(g.monto) || 0) < UMBRAL_GASTO_HORMIGA
      );
      if (hormigas.length) return { estado: 'fallido', progreso: (dia - 1) / 7, detalle: { dia } };
      if (hoy > fin) return { estado: 'logrado', progreso: 1, detalle: { dia: 7 } };
      return { estado: 'activo', progreso: (dia - 1) / 7, detalle: { dia } };
    }

    case 'dias_sin_gastar': {
      const META = 3;
      // Solo cuentan los días ya terminados (hoy todavía puede haber gastos).
      const ultimoCerrado = hoy > fin ? fin : sumarDias(hoy, -1);
      let logrados = 0;
      for (let f = inicio; f <= ultimoCerrado; f = sumarDias(f, 1)) {
        if (!gastos.some((g) => g.fecha === f)) logrados++;
      }
      if (logrados >= META) return { estado: 'logrado', progreso: 1, detalle: { logrados: META, meta: META } };
      const quedan = hoy > fin ? 0 : diasEntre(hoy < inicio ? inicio : hoy, fin) + 1;
      if (logrados + quedan < META) return { estado: 'fallido', progreso: logrados / META, detalle: { logrados, meta: META } };
      return { estado: 'activo', progreso: logrados / META, detalle: { logrados, meta: META } };
    }

    case 'menos_que_semana': {
      const limite = Number(reto.limite) || 0;
      const gastado = sumaGastos(gastos, inicio, hastaHoy);
      const progreso = limite > 0 ? Math.min(gastado / limite, 1) : 1;
      if (gastado > limite) return { estado: 'fallido', progreso: 1, detalle: { gastado, limite, dia } };
      if (hoy > fin) return { estado: 'logrado', progreso, detalle: { gastado, limite, dia: 7 } };
      return { estado: 'activo', progreso, detalle: { gastado, limite, dia } };
    }

    case '52_semanas': {
      const hechas = Number(reto.semanasHechas) || 0;
      const ahorrado = (BASE_52_SEMANAS * hechas * (hechas + 1)) / 2;
      const siguiente = BASE_52_SEMANAS * (hechas + 1);
      const semanaActual = Math.min(Math.floor(diasEntre(inicio, hoy) / 7) + 1, 52);
      // Solo se puede marcar hasta la semana en curso, no adelantar semanas.
      const alDia = hechas >= semanaActual;
      const proximaSemana = sumarDias(inicio, semanaActual * 7);
      if (hechas >= 52) return { estado: 'logrado', progreso: 1, detalle: { hechas, ahorrado, siguiente: 0, semanaActual, alDia: true } };
      return { estado: 'activo', progreso: hechas / 52, detalle: { hechas, ahorrado, siguiente, semanaActual, alDia, proximaSemana } };
    }

    default:
      return { estado: 'activo', progreso: 0, detalle: {} };
  }
}

// ---- Guardado -----------------------------------------------------------

async function leer() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.RETOS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function guardar(lista) {
  await AsyncStorage.setItem(STORAGE_KEYS.RETOS, JSON.stringify(lista));
}

async function gastosDesde(desde) {
  const db = await obtenerDb();
  return db.getAllAsync(
    `SELECT fecha, monto FROM transacciones WHERE tipo = 'GASTO' AND fecha >= ?`,
    [desde]
  );
}

// Retos visibles (no descartados) con su evaluación de hoy.
export async function obtenerRetos() {
  const lista = (await leer()).filter((r) => !r.cerrado);
  if (!lista.length) return [];
  const hoy = fechaLocalHoy();
  const desde = lista.reduce((min, r) => (r.inicio < min ? r.inicio : min), hoy);
  const gastos = await gastosDesde(sumarDias(desde, -7));
  return lista.map((r) => ({ ...r, ...evaluarReto(r, gastos, hoy) }));
}

// Empieza un reto hoy. Devuelve { ok, motivo }.
export async function iniciarReto(tipo) {
  const lista = await leer();
  if (lista.some((r) => r.tipo === tipo && !r.cerrado)) return { ok: false, motivo: 'Ya tienes este reto en curso.' };
  const hoy = fechaLocalHoy();
  const reto = { id: generarId('reto-'), tipo, inicio: hoy };

  if (tipo === 'menos_que_semana') {
    const gastos = await gastosDesde(sumarDias(hoy, -7));
    reto.limite = sumaGastos(gastos, sumarDias(hoy, -7), sumarDias(hoy, -1));
    if (reto.limite <= 0) {
      return { ok: false, motivo: 'No hay gastos de los últimos 7 días para comparar. Registra una semana y vuelve a intentarlo.' };
    }
  }
  if (tipo === '52_semanas') reto.semanasHechas = 0;

  await guardar([...lista, reto]);
  return { ok: true };
}

export async function marcarSemanaAhorrada(id) {
  const lista = await leer();
  const reto = lista.find((r) => r.id === id);
  if (!reto) return;
  const semanaActual = Math.min(Math.floor(diasEntre(reto.inicio, fechaLocalHoy()) / 7) + 1, 52);
  reto.semanasHechas = Math.min((Number(reto.semanasHechas) || 0) + 1, semanaActual);
  await guardar(lista);
}

// Quita un reto de la lista (abandonarlo o descartar uno terminado).
export async function cerrarReto(id) {
  const lista = await leer();
  const reto = lista.find((r) => r.id === id);
  if (reto) reto.cerrado = true;
  await guardar(lista);
}
