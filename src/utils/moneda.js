// Formato de dinero para toda la app, en la moneda que el usuario eligió en
// Ajustes.
//
// Todos los montos se guardan en pesos colombianos (COP). Para mostrarlos se
// convierten con la tasa del día (services/tasasCambio) y se escriben con el
// símbolo y los decimales de la moneda elegida. Si la moneda es COP no hay
// conversión y se ve igual que siempre: "$12.500".
//
// Dos formas de usarlo:
//  - En pantallas y componentes: el hook useMoneda() (context/ThemeContext),
//    que se vuelve a dibujar cuando cambias la moneda.
//  - En servicios sin React (notificaciones, consejos, PDF, widgets):
//    formatearDinero(), que usa la moneda y tasas guardadas aquí. La app las
//    configura al abrir (ThemeContext) y el widget las carga con
//    cargarMonedaGuardada() porque corre sin la app abierta.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { convertir, obtenerSimbolo, obtenerTasas } from '../services/tasasCambio';

// Monedas que normalmente se escriben sin decimales.
const SIN_DECIMALES = ['COP', 'JPY', 'ARS'];

let estado = { moneda: 'COP', tasas: null };

export function configurarMoneda(moneda, tasas) {
  estado = { moneda: moneda || 'COP', tasas: tasas ?? estado.tasas };
}

export function monedaActual() {
  return estado.moneda;
}

// Para contextos sin la app abierta (widget de Android): lee la moneda
// guardada y las tasas (caché o respaldo, ver obtenerTasas).
export async function cargarMonedaGuardada() {
  try {
    const moneda = (await AsyncStorage.getItem(STORAGE_KEYS.THEME_MONEDA)) || 'COP';
    const tasas = moneda === 'COP' ? null : await obtenerTasas();
    configurarMoneda(moneda, tasas);
  } catch (e) {
    console.log('No se pudo cargar la moneda guardada:', e.message);
  }
}

// montoCOP: monto en pesos colombianos (como se guarda todo).
// Opciones:
//  - signo: true para anteponer "+" a los positivos ("−" siempre va en los
//    negativos).
//  - decimales: fuerza la cantidad de decimales (si no, 0 para COP/JPY/ARS
//    y 2 para el resto).
//  - moneda / tasas: para formatear con otra moneda que la configurada.
export function formatearDinero(montoCOP, opciones = {}) {
  const moneda = opciones.moneda ?? estado.moneda;
  const tasas = opciones.tasas ?? estado.tasas;
  const n = Number(montoCOP) || 0;

  // Sin tasas todavía (primer arranque sin internet) no se puede convertir:
  // se muestra en COP antes que un número equivocado con otro símbolo.
  const puedeConvertir = moneda === 'COP' || !!tasas?.[moneda];
  const monedaFinal = puedeConvertir ? moneda : 'COP';
  const valor = monedaFinal === 'COP' ? n : convertir(n, 'COP', monedaFinal, tasas);

  const decimales = opciones.decimales ?? (SIN_DECIMALES.includes(monedaFinal) ? 0 : 2);
  const absoluto = Math.abs(valor);
  const texto = absoluto.toLocaleString('es-CO', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });

  // Que un -0,4 redondeado a "0" no salga como "−$0".
  const esCero = Number(absoluto.toFixed(decimales)) === 0;
  const prefijo = valor < 0 && !esCero ? '−' : opciones.signo && !esCero ? '+' : '';
  return `${prefijo}${obtenerSimbolo(monedaFinal)}${texto}`;
}

// ---------------------------------------------------------------------------
// Montos que escribe el usuario
//
// Lo que se escribe en los campos de dinero está en la moneda elegida, pero
// todo se guarda en COP. Estas dos funciones hacen el viaje de ida y vuelta.

// Moneda efectiva para escribir: si aún no hay tasas para convertir, se
// escribe en COP (igual que formatearDinero, que en ese caso muestra COP).
function monedaEfectiva(opciones = {}) {
  const moneda = opciones.moneda ?? estado.moneda;
  const tasas = opciones.tasas ?? estado.tasas;
  return moneda === 'COP' || !tasas?.[moneda] ? { moneda: 'COP', tasas } : { moneda, tasas };
}

// Texto escrito por el usuario → número. Reglas:
// - "12,5" o "12.5" → 12.5 (coma o punto decimal).
// - "1.500" o "1,500" → 1500: un solo separador seguido de exactamente 3
//   cifras es de miles (en plata nunca se escriben 3 decimales). "0.500"
//   sí es 0.5.
// - "1.500.000" → 1500000: el mismo separador repetido es de miles.
// - "1.500,50" o "1,500.50" → 1500.5: con los dos, el último es el decimal.
export function leerNumero(texto) {
  let t = String(texto ?? '').trim().replace(/\s/g, '');
  if (!t) return NaN;
  const puntos = (t.match(/\./g) || []).length;
  const comas = (t.match(/,/g) || []).length;
  if (puntos && comas) {
    const decimal = t.lastIndexOf('.') > t.lastIndexOf(',') ? '.' : ',';
    const miles = decimal === '.' ? ',' : '.';
    t = t.split(miles).join('').replace(decimal, '.');
  } else if (puntos + comas > 1) {
    t = t.replace(/[.,]/g, '');
  } else if (puntos + comas === 1) {
    const [entero, resto] = t.split(/[.,]/);
    const esMiles = /^\d{3}$/.test(resto) && /^-?\d{1,3}$/.test(entero) && Number(entero) !== 0;
    t = esMiles ? entero + resto : `${entero}.${resto}`;
  }
  return parseFloat(t);
}

// Texto para precargar un campo con un monto guardado en COP, ya convertido
// a la moneda elegida (ej. al editar una transacción). Sin símbolo.
export function montoParaEditar(montoCOP, opciones = {}) {
  const n = Number(montoCOP);
  if (!Number.isFinite(n)) return '';
  const { moneda, tasas } = monedaEfectiva(opciones);
  if (moneda === 'COP') return String(n);
  const valor = convertir(n, 'COP', moneda, tasas);
  const decimales = SIN_DECIMALES.includes(moneda) ? 0 : 2;
  return String(Number(valor.toFixed(decimales)));
}

// Monto escrito por el usuario (en la moneda elegida) → COP para guardar.
// Devuelve NaN si el texto no es un número.
// `original` (en COP): si el campo venía precargado con ese monto y el
// usuario no lo cambió, se devuelve tal cual, para que editar otra cosa no
// altere el monto por redondeos de la conversión.
export function aCOP(texto, opciones = {}) {
  const { original, ...resto } = opciones;
  if (original !== undefined && original !== null) {
    const escrito = String(texto).trim();
    // También el texto en COP: el campo pudo precargarse antes de que
    // llegaran las tasas.
    if (escrito === montoParaEditar(original, resto) || escrito === String(Number(original))) {
      return Number(original);
    }
  }
  const n = leerNumero(texto);
  if (!Number.isFinite(n)) return NaN;
  const { moneda, tasas } = monedaEfectiva(resto);
  if (moneda === 'COP') return n;
  return Math.round(convertir(n, moneda, 'COP', tasas));
}

// Símbolo de la moneda en la que se escribe (para mostrar junto al campo).
export function simboloEntrada(opciones = {}) {
  return obtenerSimbolo(monedaEfectiva(opciones).moneda);
}
