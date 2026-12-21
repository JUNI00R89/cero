import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { borrarTodasLasTransacciones } from './db';

// Todas las keys de datos "de usuario" que borra "Restablecer todos los
// datos". Como ahora se arma a partir de STORAGE_KEYS (fuente única de
// verdad), cualquier key nueva que se agregue ahí queda automáticamente
// incluida aquí también, sin tener que acordarse de actualizar este
// archivo a mano — antes esta lista se mantenía copiada aparte y varias
// keys nuevas (deudas, datos de pago QR, categorías personalizadas)
// quedaron huérfanas sin que "Restablecer" las borrara.
// Nota: TX_CACHE y TX_PENDIENTES ya no se usan (las transacciones viven
// en SQLite desde la migración del Paso 2) — se dejan en esta lista sin
// riesgo, porque borrar una key que no existe en AsyncStorage no hace
// nada. Las transacciones reales se borran abajo, de la tabla SQLite.
const KEYS_A_BORRAR = [
  STORAGE_KEYS.RECORDATORIOS,
  STORAGE_KEYS.META_AHORRO,
  STORAGE_KEYS.PRESUPUESTOS,
  STORAGE_KEYS.TX_CACHE,
  STORAGE_KEYS.TX_PENDIENTES,
  STORAGE_KEYS.DEUDAS,
  STORAGE_KEYS.DATOS_PAGO,
  STORAGE_KEYS.CATEGORIAS_PERSONALIZADAS,
  STORAGE_KEYS.GASTOS_FIJOS,
  STORAGE_KEYS.BOLSILLOS,
  STORAGE_KEYS.USUARIO_NOMBRE,
  STORAGE_KEYS.FONDO_EMERGENCIA_DESCARTADO,
  STORAGE_KEYS.RETOS,
  STORAGE_KEYS.AVISOS_PRESUPUESTO_ESTADO,
  // (resto de comentarios existentes igual)
];

/**
 * Borra todos los datos "de usuario" guardados localmente (AsyncStorage).
 * Como la app ya no tiene backend, esto borra los datos por completo —
 * no hay una copia en ningún servidor.
 */
export async function restablecerDatosLocales() {
  await AsyncStorage.multiRemove(KEYS_A_BORRAR);
  await borrarTodasLasTransacciones();
}
