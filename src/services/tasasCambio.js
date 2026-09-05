import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';

const KEY_TASAS = STORAGE_KEYS.TASAS_CAMBIO;
const KEY_FECHA = STORAGE_KEYS.TASAS_FECHA;

// Frankfurter no soporta COP, ARS, MXN directamente.
// Usamos Open Exchange Rates (gratuito, sin clave) como alternativa,
// que sí incluye estas monedas. Si falla, usamos tasas aproximadas de respaldo.
const API_URL = 'https://open.er-api.com/v6/latest/USD';

// Tasas de respaldo (aproximadas, agosto 2026) para cuando no hay conexión
// o la API falla. Se actualizan automáticamente cuando hay internet.
const TASAS_RESPALDO = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  COP: 4100,
  MXN: 17.1,
  ARS: 930,
  BRL: 5.1,
  JPY: 149,
  AUD: 1.53,
  CAD: 1.36,
};

export const MONEDAS = [
  { key: 'COP', label: 'Peso Colombiano',       simbolo: '$'  },
  { key: 'USD', label: 'Dólar Estadounidense',   simbolo: 'US$'},
  { key: 'EUR', label: 'Euro',                   simbolo: '€'  },
  { key: 'MXN', label: 'Peso Mexicano',          simbolo: '$'  },
  { key: 'ARS', label: 'Peso Argentino',         simbolo: '$'  },
  { key: 'BRL', label: 'Real Brasileño',         simbolo: 'R$' },
  { key: 'GBP', label: 'Libra Esterlina',        simbolo: '£'  },
  { key: 'JPY', label: 'Yen Japonés',            simbolo: '¥'  },
  { key: 'AUD', label: 'Dólar Australiano',      simbolo: 'A$' },
  { key: 'CAD', label: 'Dólar Canadiense',       simbolo: 'C$' },
];

async function obtenerTasasDelAPI() {
  try {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error('Error en API de tasas');
    const data = await response.json();

    if (!data.rates) throw new Error('Respuesta inesperada del API');

    // Filtramos solo las monedas que usamos
    const tasas = {};
    MONEDAS.forEach(({ key }) => {
      tasas[key] = data.rates[key] ?? TASAS_RESPALDO[key] ?? 1;
    });
    tasas['USD'] = 1;

    await AsyncStorage.setItem(KEY_TASAS, JSON.stringify(tasas));
    await AsyncStorage.setItem(KEY_FECHA, new Date().toISOString());

    return tasas;
  } catch (e) {
    console.log('Error obteniendo tasas del API:', e.message);
    return null;
  }
}

async function obtenerTasasEnCache() {
  try {
    const raw   = await AsyncStorage.getItem(KEY_TASAS);
    const fecha = await AsyncStorage.getItem(KEY_FECHA);
    if (!raw || !fecha) return null;

    const horas = (new Date() - new Date(fecha)) / 3600000;
    if (horas > 24) return null; // Vencidas

    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function obtenerTasas() {
  // 1. Caché fresco
  let tasas = await obtenerTasasEnCache();
  if (tasas) return tasas;

  // 2. API en vivo
  tasas = await obtenerTasasDelAPI();
  if (tasas) return tasas;

  // 3. Caché viejo como último recurso
  try {
    const raw = await AsyncStorage.getItem(KEY_TASAS);
    if (raw) return JSON.parse(raw);
  } catch { /* nada */ }

  // 4. Tasas de respaldo hardcodeadas
  return { ...TASAS_RESPALDO };
}

export function convertir(monto, monedaOrigen, monedaDestino, tasas) {
  if (!tasas || monedaOrigen === monedaDestino) return monto;
  const to = tasas[monedaOrigen];
  const td = tasas[monedaDestino];
  if (!to || !td) return monto;
  return (monto / to) * td;
}

export function obtenerSimbolo(key) {
  return MONEDAS.find((m) => m.key === key)?.simbolo ?? '$';
}

export function formatearMonto(monto, moneda) {
  const simbolo = obtenerSimbolo(moneda);
  const num = Number(monto);
  const decimales = ['JPY'].includes(moneda) ? 0 : 2;
  return `${simbolo}${num.toLocaleString('es-CO', { minimumFractionDigits: decimales, maximumFractionDigits: decimales })}`;
}