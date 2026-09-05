import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';

const KEY = STORAGE_KEYS.META_AHORRO;

export async function obtenerMeta() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function guardarMeta({ nombre, montoObjetivo, fechaLimite }) {
  const nueva = { nombre, montoObjetivo, fechaLimite, aportes: [] };
  await AsyncStorage.setItem(KEY, JSON.stringify(nueva));
  return nueva;
}

export async function registrarAporte(monto) {
  const meta = await obtenerMeta();
  if (!meta) throw new Error('No hay meta activa');
  meta.aportes.push({ monto, fecha: new Date().toISOString() });
  await AsyncStorage.setItem(KEY, JSON.stringify(meta));
  return meta;
}

export async function eliminarMeta() {
  await AsyncStorage.removeItem(KEY);
}