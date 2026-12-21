import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { formatearFechaLocal } from '../utils/fechas';

// Consejos generales de la semana, leídos de una hoja de Google Sheets
// compartida como "cualquiera con el enlace puede ver". Para agregar un
// consejo basta con escribir una fila nueva (columna A: título, B: texto);
// no hace falta sacar otra versión de la app.
//
// - La hoja se descarga como CSV como mucho una vez al día y se guarda una
//   copia, así la app funciona sin internet.
// - Cada semana se elige un consejo que no hayas visto. Cuando ya viste
//   todos, se empieza de nuevo.
// - Si nunca se pudo descargar la hoja, se usan los de CONSEJOS_BASE.
// La app solo descarga la hoja: no envía nada a Google.

const ID_HOJA = '1grwtc5KnHt_VeOomYS_ofujf1tQy46SsGW7F3a3XcdU';
export const URL_CONSEJOS = `https://docs.google.com/spreadsheets/d/${ID_HOJA}/export?format=csv`;

const UN_DIA = 24 * 60 * 60 * 1000;
const ESPERA_MAXIMA = 8000;

export const CONSEJOS_BASE = [
  { titulo: 'Págate a ti primero', texto: 'Apenas recibas tu ingreso, aparta lo de tus metas antes de empezar a gastar. Lo que no ves, no lo gastas.' },
  { titulo: 'La regla de las 24 horas', texto: 'Si una compra no estaba planeada, espera un día antes de hacerla. Muchas ganas de comprar se pasan solas.' },
  { titulo: 'Revisa tus suscripciones', texto: 'Mira tus cobros mensuales y cancela las suscripciones que ya no usas. Son gastos pequeños que se repiten cada mes.' },
  { titulo: 'Anota todo, aunque sea poco', texto: 'Los gastos pequeños son los que más se escapan. Registrarlos todos te muestra a dónde se va tu plata de verdad.' },
  { titulo: 'Ponle nombre a tu ahorro', texto: 'Es más fácil ahorrar para "Viaje a Cartagena" que "para ahorrar". Crea una meta con nombre y fecha.' },
  { titulo: 'Deudas: primero la más cara', texto: 'Si tienes varias deudas, paga el mínimo en todas y lo que sobre ponlo en la que cobra más interés.' },
];

// CSV simple con comillas: "a, b" y "" para una comilla dentro del texto.
export function leerCSV(texto) {
  const filas = [];
  let fila = [];
  let campo = '';
  let entreComillas = false;
  const t = texto.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (entreComillas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') entreComillas = false;
      else campo += c;
    } else if (c === '"') entreComillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      fila.push(campo); filas.push(fila); fila = []; campo = '';
    } else campo += c;
  }
  if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
  return filas;
}

// Filas de la hoja → [{ titulo, texto }]. Se salta el encabezado y las
// filas incompletas, y quita títulos repetidos.
export function consejosDesdeCSV(texto) {
  const vistos = new Set();
  const lista = [];
  for (const [a = '', b = ''] of leerCSV(texto)) {
    const titulo = a.trim();
    const cuerpo = b.trim();
    if (!titulo || !cuerpo) continue;
    if (titulo.toLowerCase() === 'titulo' || titulo.toLowerCase() === 'título') continue;
    if (vistos.has(titulo)) continue;
    vistos.add(titulo);
    lista.push({ titulo, texto: cuerpo });
  }
  return lista;
}

// Lunes de la semana de `hoy`, como 'YYYY-MM-DD': identifica la semana.
export function claveSemana(hoy = new Date()) {
  const lunes = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  lunes.setDate(lunes.getDate() - ((lunes.getDay() + 6) % 7));
  return formatearFechaLocal(lunes);
}

// Elige el consejo de la semana. Durante la misma semana se mantiene el
// mismo; en una semana nueva se toma el primero (en el orden de la hoja)
// que no hayas visto. Devuelve { consejo, estado } con el estado a guardar.
export function elegirConsejoSemana(lista, estado, semana) {
  if (!lista.length) return { consejo: null, estado };
  const previo = estado || { semana: null, titulo: null, vistos: [] };

  const actual = previo.semana === semana && lista.find((c) => c.titulo === previo.titulo);
  if (actual) return { consejo: actual, estado: previo };

  let vistos = (previo.vistos || []).filter((t) => lista.some((c) => c.titulo === t));
  let disponibles = lista.filter((c) => !vistos.includes(c.titulo));
  if (disponibles.length === 0) {
    // Ya los viste todos: se empieza de nuevo, sin repetir el de la semana pasada.
    vistos = [];
    disponibles = lista.length > 1 ? lista.filter((c) => c.titulo !== previo.titulo) : lista;
  }
  const consejo = disponibles[0];
  return { consejo, estado: { semana, titulo: consejo.titulo, vistos: [...vistos, consejo.titulo] } };
}

async function descargarConsejos() {
  const control = new AbortController();
  const espera = setTimeout(() => control.abort(), ESPERA_MAXIMA);
  try {
    const res = await fetch(URL_CONSEJOS, { signal: control.signal });
    if (!res.ok) return null;
    const lista = consejosDesdeCSV(await res.text());
    return lista.length ? lista : null;
  } catch {
    return null;
  } finally {
    clearTimeout(espera);
  }
}

// Lista de consejos: la copia guardada si es de hoy; si no, se intenta
// descargar la hoja y, si falla, se usa la copia vieja o la lista base.
export async function obtenerListaConsejos({ forzar = false } = {}) {
  let copia = null;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.CONSEJOS_HOJA);
    copia = raw ? JSON.parse(raw) : null;
  } catch {}

  const reciente = copia?.lista?.length && Date.now() - (copia.fecha || 0) < UN_DIA;
  if (reciente && !forzar) return copia.lista;

  const lista = await descargarConsejos();
  if (lista) {
    await AsyncStorage.setItem(STORAGE_KEYS.CONSEJOS_HOJA, JSON.stringify({ fecha: Date.now(), lista }));
    return lista;
  }
  return copia?.lista?.length ? copia.lista : CONSEJOS_BASE;
}

// Consejo general de esta semana, ya marcado como visto.
export async function obtenerConsejoGeneral(hoy = new Date()) {
  const lista = await obtenerListaConsejos();
  let estado = null;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.CONSEJOS_VISTOS);
    estado = raw ? JSON.parse(raw) : null;
  } catch {}
  const r = elegirConsejoSemana(lista, estado, claveSemana(hoy));
  if (r.estado !== estado) {
    await AsyncStorage.setItem(STORAGE_KEYS.CONSEJOS_VISTOS, JSON.stringify(r.estado));
  }
  return r.consejo;
}
