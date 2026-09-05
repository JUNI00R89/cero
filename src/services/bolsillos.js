import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';

const KEY = STORAGE_KEYS.BOLSILLOS;

export async function obtenerBolsillos() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.log('Error leyendo bolsillos:', e.message);
    return [];
  }
}

export async function crearBolsillo({ nombre, banco, saldo }) {
  const lista = await obtenerBolsillos();
  const nuevo = {
    id: `bolsillo-${Date.now()}`,
    nombre: nombre.trim(),
    banco,
    saldo: Number(saldo) || 0,
  };
  const actualizada = [...lista, nuevo];
  await AsyncStorage.setItem(KEY, JSON.stringify(actualizada));
  return nuevo;
}

export async function editarBolsillo(id, cambios) {
  const lista = await obtenerBolsillos();
  const actualizada = lista.map((b) =>
    b.id === id
      ? { ...b, ...cambios, saldo: cambios.saldo !== undefined ? Number(cambios.saldo) || 0 : b.saldo }
      : b
  );
  await AsyncStorage.setItem(KEY, JSON.stringify(actualizada));
  return actualizada.find((b) => b.id === id);
}

export async function eliminarBolsillo(id) {
  const lista = await obtenerBolsillos();
  const actualizada = lista.filter((b) => b.id !== id);
  await AsyncStorage.setItem(KEY, JSON.stringify(actualizada));
}
