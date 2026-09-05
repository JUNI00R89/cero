import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';

const KEY = STORAGE_KEYS.DATOS_PAGO;

export async function obtenerDatosPago() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : { nombre: '', metodo: '', numero: '', linkQr: '', qrUri: null };
  } catch (e) {
    return { nombre: '', metodo: '', numero: '', linkQr: '', qrUri: null };
  }
}

export async function guardarDatosPago(datos) {
  await AsyncStorage.setItem(KEY, JSON.stringify(datos));
}