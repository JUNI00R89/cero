import AsyncStorage from '@react-native-async-storage/async-storage';
import { ETIQUETAS_STORAGE, STORAGE_KEYS } from '../constants/storageKeys';

function tamanoEnBytes(str) {
  if (!str) return 0;
  try {
    return new TextEncoder().encode(str).length;
  } catch {
    return unescape(encodeURIComponent(str)).length;
  }
}

function contarRegistros(key, valorParsed) {
  if (Array.isArray(valorParsed)) return valorParsed.length;
  // META_AHORRO ahora es una lista (cae arriba); el objeto suelto es el
  // formato viejo de una sola meta, todavía sin migrar.
  if ((key === STORAGE_KEYS.DATOS_PAGO || key === STORAGE_KEYS.META_AHORRO) && valorParsed) return 1;
  return null;
}

export async function obtenerResumenAlmacenamiento() {
  const keys = await AsyncStorage.getAllKeys();
  const pares = await AsyncStorage.multiGet(keys);

  let totalBytes = 0;
  const items = pares.map(([key, value]) => {
    const bytes = tamanoEnBytes(value);
    totalBytes += bytes;
    let registros = null;
    try {
      registros = contarRegistros(key, JSON.parse(value));
    } catch {
      // valor simple (string plano), no aplica conteo
    }
    return { key, bytes, registros };
  });

  // Las alertas de presupuesto generan una clave por categoría/mes;
  // se agrupan en una sola fila para no saturar la lista.
  const alertas = items.filter((i) => i.key.startsWith('ALERTA_PRESUPUESTO_'));
  const normales = items.filter((i) => !i.key.startsWith('ALERTA_PRESUPUESTO_'));
  const alertasBytes = alertas.reduce((a, i) => a + i.bytes, 0);

  const lista = normales.map((i) => ({
    key: i.key,
    etiqueta: ETIQUETAS_STORAGE[i.key] || i.key,
    bytes: i.bytes,
    registros: i.registros,
  }));

  if (alertas.length > 0) {
    lista.push({
      key: 'ALERTAS_PRESUPUESTO_GRUPO',
      etiqueta: 'Alertas de presupuesto enviadas',
      bytes: alertasBytes,
      registros: alertas.length,
    });
  }

  lista.sort((a, b) => b.bytes - a.bytes);

  return { items: lista, totalBytes, totalClaves: keys.length };
}