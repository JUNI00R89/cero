import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { generarId } from '../utils/ids';

const KEY = STORAGE_KEYS.RECORDATORIOS;

export async function obtenerRecordatorios() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function guardarRecordatorio(recordatorio) {
  try {
    const lista = await obtenerRecordatorios();
    const nuevo = {
      ...recordatorio,
      id: generarId(),
      creadoEn: new Date().toISOString(),
      pagado: false,
    };
    await AsyncStorage.setItem(KEY, JSON.stringify([...lista, nuevo]));
    return nuevo;
  } catch (e) {
    throw e;
  }
}

export async function marcarPagado(id) {
  try {
    const lista = await obtenerRecordatorios();
    const actualizada = lista.map((r) =>
      r.id === id ? { ...r, pagado: !r.pagado } : r
    );
    await AsyncStorage.setItem(KEY, JSON.stringify(actualizada));
  } catch (e) {
    throw e;
  }
}

export async function eliminarRecordatorio(id) {
  try {
    const lista = await obtenerRecordatorios();
    const filtrada = lista.filter((r) => r.id !== id);
    await AsyncStorage.setItem(KEY, JSON.stringify(filtrada));
  } catch (e) {
    throw e;
  }
}

export async function actualizarNotifId(id, notifId) {
  try {
    const lista = await obtenerRecordatorios();
    const actualizada = lista.map((r) =>
      r.id === id ? { ...r, notifId } : r
    );
    await AsyncStorage.setItem(KEY, JSON.stringify(actualizada));
  } catch (e) {
    throw e;
  }
}