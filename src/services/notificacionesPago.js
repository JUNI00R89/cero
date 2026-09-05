// Detector de pagos por notificación.
//
// Migrado a "react-native-android-notification-listener", que sí soporta
// Headless JS de verdad (funciona con la app cerrada por completo — ver
// notification-task-handler.js en la raíz del proyecto y su registro en
// index.js). API confirmada contra el código fuente/README real de la
// librería:
//   import RNAndroidNotificationListener, {
//     RNAndroidNotificationListenerHeadlessJsName,
//   } from 'react-native-android-notification-listener';
//   RNAndroidNotificationListener.getPermissionStatus() -> 'authorized' | 'denied' | 'unknown'
//   RNAndroidNotificationListener.requestPermission()   -> abre Ajustes del sistema
// No requiere config plugin de Expo ni tocar app.json: la librería trae su
// propio AndroidManifest.xml y el autolinking de RN >= 0.60 lo mezcla solo.
//
// - NUNCA guarda una transacción sola. Solo interpreta el texto y, si logra
//   sacar un monto con confianza razonable, guarda un "pago pendiente de
//   confirmar" para que el usuario lo revise en el formulario normal de
//   agregar transacción antes de que quede guardado.
// - Los parsers de texto son un punto de partida con patrones típicos de
//   cada banco, no una garantía: los bancos cambian el texto de sus
//   notificaciones sin aviso. Se ajustan con notificaciones reales cuando
//   las tengas a mano.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { fechaLocalHoy, horaLocalAhora } from '../utils/fechas';
import { notificarPagoDetectado } from './notificaciones';

// Paquetes de Android verificados (vienen del id= en la URL de cada app en
// Google Play, no adivinados).
export const PAQUETES_BANCOS = {
  'co.com.bancolombia.personas.superapp': 'Bancolombia',
  'com.nequi.MobileApp':                  'Nequi',
  'com.davivienda.daviplataapp':          'Daviplata',
};

// Saca un monto en pesos colombianos de un texto, ej. "$45.000" o
// "$45.000,50" o "COP 45.000" -> 45000. Devuelve null si no encuentra nada
// que parezca un monto de dinero.
function extraerMonto(texto) {
  if (!texto) return null;
  const match = texto.match(/\$\s?([\d.,]+)/) || texto.match(/COP\s?([\d.,]+)/i);
  if (!match) return null;
  // Quita separadores de miles (puntos) y cualquier decimal (coma), nos
  // quedamos con el número entero de pesos.
  const soloDigitos = match[1].split(',')[0].replace(/\./g, '');
  const numero = parseInt(soloDigitos, 10);
  return Number.isFinite(numero) && numero > 0 ? numero : null;
}

// Intenta sacar a quién/dónde se le pagó, para usarlo como descripción.
// Muy aproximado a propósito — el usuario siempre puede editarlo antes de
// guardar, así que es mejor un intento imperfecto que ninguno.
function extraerComercio(texto) {
  if (!texto) return '';
  const patrones = [
    /en\s+([A-ZÁÉÍÓÚÑ0-9*._ -]{3,40})(?:\s+aprobada|\s+por|$)/i,
    /a\s+([A-ZÁÉÍÓÚÑ0-9*._ -]{3,40})(?:\s+realizada|\s+por|$)/i,
  ];
  for (const p of patrones) {
    const m = texto.match(p);
    if (m) return m[1].trim();
  }
  return '';
}

// Un parser por banco. Cada uno recibe el texto completo de la notificación
// (title + text + bigText concatenados) y devuelve { monto, descripcion,
// tipo } o null si no pudo interpretarla con confianza.
const PARSERS = {
  Bancolombia: (texto) => {
    const monto = extraerMonto(texto);
    if (!monto) return null;
    // Heurística simple: si dice "recibiste"/"recibido"/"consignación" es
    // ingreso; cualquier otra cosa con un monto se asume gasto (compra,
    // transferencia enviada, pago). El usuario confirma antes de guardar.
    const esIngreso = /recib|consignaci[oó]n/i.test(texto);
    return {
      monto,
      descripcion: extraerComercio(texto) || 'Bancolombia',
      tipo: esIngreso ? 'INGRESO' : 'GASTO',
    };
  },
  Nequi: (texto) => {
    const monto = extraerMonto(texto);
    if (!monto) return null;
    const esIngreso = /recib|te enviaron|ingres[oó]/i.test(texto);
    return {
      monto,
      descripcion: extraerComercio(texto) || 'Nequi',
      tipo: esIngreso ? 'INGRESO' : 'GASTO',
    };
  },
  Daviplata: (texto) => {
    const monto = extraerMonto(texto);
    if (!monto) return null;
    const esIngreso = /recib|ingres[oó]/i.test(texto);
    return {
      monto,
      descripcion: extraerComercio(texto) || 'Daviplata',
      tipo: esIngreso ? 'INGRESO' : 'GASTO',
    };
  },
};

// Punto de entrada: se llama desde notification-task-handler.js (el
// Headless Task) con { packageName, title, text, bigText } ya traducido
// del formato crudo de la librería. Si logra interpretar un pago, lo deja
// guardado como pendiente de confirmar y devuelve el objeto guardado; si
// no, devuelve null sin hacer nada.
export async function procesarNotificacionBancaria(notification) {
  const banco = PAQUETES_BANCOS[notification?.packageName];
  if (!banco) return null;

  const activo = await AsyncStorage.getItem(STORAGE_KEYS.DETECTOR_PAGOS_ACTIVO);
  if (activo !== 'true') return null;

  const textoCompleto = [notification.title, notification.text, notification.bigText]
    .filter(Boolean)
    .join(' ');

  const parser = PARSERS[banco];
  const resultado = parser ? parser(textoCompleto) : null;
  if (!resultado) return null;

  const pagoPendiente = {
    ...resultado,
    banco,
    fecha: fechaLocalHoy(),
    hora: horaLocalAhora(),
    detectadoEn: Date.now(),
  };

  await AsyncStorage.setItem(STORAGE_KEYS.PAGO_PENDIENTE_CONFIRMAR, JSON.stringify(pagoPendiente));
  await notificarPagoDetectado(pagoPendiente).catch((e) =>
    console.log('No se pudo mostrar la notificación de pago detectado:', e.message)
  );
  return pagoPendiente;
}

// Lee (y borra) el pago pendiente, si hay uno. Se usa al abrir/reanudar la
// app para preguntar "¿registramos esto?".
export async function tomarPagoPendiente() {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.PAGO_PENDIENTE_CONFIRMAR);
  if (!raw) return null;
  await AsyncStorage.removeItem(STORAGE_KEYS.PAGO_PENDIENTE_CONFIRMAR);
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// Consulta el estado del permiso especial de Android sin abrir nada —
// útil para mostrar en Configuración si ya está activo o no.
// Devuelve 'authorized' | 'denied' | 'unknown'.
export async function estadoPermisoNotificaciones() {
  const RNAndroidNotificationListener = (
    await import('react-native-android-notification-listener')
  ).default;
  return RNAndroidNotificationListener.getPermissionStatus();
}

// Activa el detector: abre Ajustes del sistema para que el usuario
// conceda el permiso especial "Acceso a notificaciones" (este permiso NO
// se puede pedir con un diálogo normal, Android obliga a que el usuario
// lo active a mano desde Ajustes — requestPermission() solo abre esa
// pantalla, no lo activa automáticamente).
export async function activarDetectorPagos() {
  const RNAndroidNotificationListener = (
    await import('react-native-android-notification-listener')
  ).default;

  RNAndroidNotificationListener.requestPermission();
  await AsyncStorage.setItem(STORAGE_KEYS.DETECTOR_PAGOS_ACTIVO, 'true');
}

export async function desactivarDetectorPagos() {
  await AsyncStorage.setItem(STORAGE_KEYS.DETECTOR_PAGOS_ACTIVO, 'false');
}