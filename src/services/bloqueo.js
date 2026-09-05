import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';
import { STORAGE_KEYS } from '../constants/storageKeys';

const KEY_PIN = STORAGE_KEYS.APP_PIN;
const KEY_BLOQUEO_ACTIVO = STORAGE_KEYS.APP_BLOQUEO_ACTIVO;

export async function tieneBloqueoActivo() {
  const valor = await SecureStore.getItemAsync(KEY_BLOQUEO_ACTIVO);
  return valor === 'true';
}

export async function activarBloqueo(pin) {
  await SecureStore.setItemAsync(KEY_PIN, pin);
  await SecureStore.setItemAsync(KEY_BLOQUEO_ACTIVO, 'true');
}

export async function desactivarBloqueo() {
  await SecureStore.deleteItemAsync(KEY_PIN);
  await SecureStore.setItemAsync(KEY_BLOQUEO_ACTIVO, 'false');
}

export async function verificarPin(pinIngresado) {
  const pinGuardado = await SecureStore.getItemAsync(KEY_PIN);
  return pinGuardado === pinIngresado;
}

export async function hayBiometriaDisponible() {
  const compatible = await LocalAuthentication.hasHardwareAsync();
  const tieneRegistrada = await LocalAuthentication.isEnrolledAsync();
  return compatible && tieneRegistrada;
}

export async function autenticarConBiometria() {
  const resultado = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Desbloquea Wallet',
    cancelLabel: 'Usar PIN',
    fallbackLabel: 'Usar PIN',
  });
  return resultado.success;
}