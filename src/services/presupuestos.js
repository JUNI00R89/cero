import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';

const KEY = STORAGE_KEYS.PRESUPUESTOS;

// Guarda { [categoria]: limite }
export async function obtenerPresupuestos() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export async function guardarPresupuesto(categoria, limite) {
  try {
    const actuales = await obtenerPresupuestos();
    const nuevos = { ...actuales, [categoria]: limite };
    await AsyncStorage.setItem(KEY, JSON.stringify(nuevos));
    return nuevos;
  } catch (e) {
    console.log('Error guardando presupuesto:', e.message);
    throw e;
  }
}

export async function eliminarPresupuesto(categoria) {
  try {
    const actuales = await obtenerPresupuestos();
    const { [categoria]: _, ...resto } = actuales;
    await AsyncStorage.setItem(KEY, JSON.stringify(resto));
    return resto;
  } catch (e) {
    console.log('Error eliminando presupuesto:', e.message);
    throw e;
  }
}