import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { calcularDatosWidget } from '../utils/widgetData';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    // shouldShowAlert está obsoleto; ahora se separa en banner y lista.
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function pedirPermisoNotificaciones() {
  if (!Device.isDevice) return false;
  const { status: existente } = await Notifications.getPermissionsAsync();
  let final = existente;
  if (existente !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    final = status;
  }
  if (Platform.OS === 'android') {
    // En Expo Go (SDK 58) el módulo nativo rechaza esta llamada con un
    // NullPointerException. Si falla, se sigue sin el canal: el permiso ya
    // quedó resuelto arriba y el arranque de la app no debe romperse por esto.
    try {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Recordatorios',
        importance: Notifications.AndroidImportance.HIGH,
      });
    } catch (e) {
      console.warn('No se pudo crear el canal de notificaciones "Recordatorios":', e?.message ?? e);
    }
  }
  return final === 'granted';
}

export async function programarNotificacionRecordatorio(recordatorio) {
  const fecha = new Date(recordatorio.fecha + 'T09:00:00');
  if (fecha <= new Date()) return null;

  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Recordatorio de pago',
      body: `Hoy debes pagar: ${recordatorio.descripcion} ($${Number(recordatorio.monto).toLocaleString('es-CO')})`,
    },
    trigger: fecha,
  });
  return id;
}


export async function notificarPresupuestoExcedido(categoria, gastado, limite) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Presupuesto excedido',
      body: `Superaste el límite de ${categoria}: gastaste $${gastado.toLocaleString('es-CO')} de $${limite.toLocaleString('es-CO')}`,
    },
    trigger: null,
  });
}



export async function notificarPagoDetectado(pago) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Detectamos un pago',
      body: `${pago.banco}: $${Number(pago.monto).toLocaleString('es-CO')}${pago.descripcion ? ' en ' + pago.descripcion : ''}. Toca para confirmarlo.`,
    },
    trigger: null,
  });
}

// Aviso para un gasto fijo (arriendo, streaming, etc.) que aún no se ha
// marcado como pagado este mes. Intenta avisar 2 días antes de la fecha
// de vencimiento; si ya pasó ese punto pero el día de vencimiento en sí
// todavía no llegó, avisa ese mismo día en la mañana. Si el vencimiento
// ya pasó por completo, no programa nada (evita notificaciones "del pasado").
export async function programarNotificacionGastoFijo(gastoFijo, fechaVencimientoStr) {
  const vencimiento = new Date(fechaVencimientoStr + 'T09:00:00');
  const aviso = new Date(vencimiento);
  aviso.setDate(aviso.getDate() - 2);

  const ahora = new Date();
  const disparoEn = aviso > ahora ? aviso : vencimiento;
  if (disparoEn <= ahora) return null;

  const esAvisoPrevio = disparoEn.getTime() === aviso.getTime();

  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: esAvisoPrevio ? 'Gasto fijo próximo a vencer' : 'Gasto fijo vence hoy',
      body: `${gastoFijo.nombre}: $${Number(gastoFijo.monto).toLocaleString('es-CO')}${esAvisoPrevio ? ' vence en 2 días' : ' — no lo olvides'}`,
    },
    trigger: disparoEn,
  });
  return id;
}

export async function cancelarNotificacion(notifId) {
  if (!notifId) return;
  await Notifications.cancelScheduledNotificationAsync(notifId);
}

// Notificación permanente "Gastado hoy" ---------------------------------
//
// Aviso fijo (no se puede deslizar para cerrar, como el de una llamada o
// música en curso) en la barra de notificaciones con el total gastado hoy.
// Se actualiza sola:
//  - Al guardar una transacción (AgregarTransaccionScreen).
//  - Cada ~30 min en segundo plano, reutilizando el mismo ciclo que ya
//    despierta el widget de pantalla de inicio (widget-task-handler.js) —
//    así no hace falta registrar una tarea en segundo plano aparte.
//  - Al abrir la app (App.js).
//
// Usa un identificador fijo: programar de nuevo con el mismo id
// reemplaza el contenido en vez de apilar notificaciones repetidas.
const ID_NOTIFICACION_PERMANENTE = 'gastado-hoy-permanente';

export async function estaActivaNotificacionPermanente() {
  const v = await AsyncStorage.getItem(STORAGE_KEYS.NOTIFICACION_PERMANENTE_ACTIVA);
  return v === 'true';
}

async function asegurarCanalPermanente() {
  // Importancia LOW: se actualiza en silencio, sin sonido ni vibración
  // cada vez que cambia el monto — solo queda fija en la barra.
  await Notifications.setNotificationChannelAsync('gastado-hoy', {
    name: 'Gastado hoy (permanente)',
    importance: Notifications.AndroidImportance.LOW,
  });
}

export async function actualizarNotificacionPermanente(info) {
  if (Platform.OS !== 'android') return;
  const activa = await estaActivaNotificacionPermanente();
  if (!activa) return;

  try {
    await asegurarCanalPermanente();
    const monto = Math.round(Math.abs(Number(info?.total) || 0));
    const montoFormateado = '$' + monto.toLocaleString('es-CO');

    await Notifications.scheduleNotificationAsync({
      identifier: ID_NOTIFICACION_PERMANENTE,
      content: {
        title: 'Gastado hoy',
        body: `${montoFormateado} en ${info?.registrosHoy || 0} movimiento(s). Toca para ver el detalle.`,
        sticky: true,
        autoDismiss: false,
        channelId: 'gastado-hoy',
      },
      trigger: null,
    });
  } catch (e) {
    console.log('No se pudo actualizar la notificación permanente:', e.message);
  }
}

export async function activarNotificacionPermanente() {
  const permiso = await pedirPermisoNotificaciones();
  if (!permiso) return false;
  await AsyncStorage.setItem(STORAGE_KEYS.NOTIFICACION_PERMANENTE_ACTIVA, 'true');
  const info = await calcularDatosWidget();
  await actualizarNotificacionPermanente(info);
  return true;
}

export async function desactivarNotificacionPermanente() {
  await AsyncStorage.setItem(STORAGE_KEYS.NOTIFICACION_PERMANENTE_ACTIVA, 'false');
  try {
    await Notifications.dismissNotificationAsync(ID_NOTIFICACION_PERMANENTE);
  } catch (e) {
    // Puede fallar si ya no estaba visible; no es un error real.
  }
}