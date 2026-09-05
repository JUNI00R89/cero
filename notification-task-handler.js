// Headless Task: esto es lo que hace que el detector funcione con la app
// CERRADA por completo. Android arranca un motor de JS temporal, aislado
// (sin pantalla, sin tu App.js), corre esta función, y lo apaga. Es el
// mismo mecanismo que ya usa widget-task-handler.js para el widget.
//
// IMPORTANTE: esta función se registra en index.js con el nombre exacto
// RNAndroidNotificationListenerHeadlessJsName (una constante que exporta
// la librería) — Android busca ese nombre específico al despertar la
// tarea, así que el registro en index.js tiene que usar esa misma
// constante, no un string inventado.
import { procesarNotificacionBancaria } from './src/services/notificacionesPago';

export default async function notificationTaskHandler({ notification }) {
  if (!notification) return;

  // La librería entrega `notification` como un STRING JSON, no un objeto
  // — hay que parsearlo primero.
  let datos;
  try {
    datos = JSON.parse(notification);
  } catch (e) {
    console.log('No se pudo parsear la notificación:', e.message);
    return;
  }

  // La librería usa el campo `app` para el paquete (ej.
  // "co.com.bancolombia.personas.superapp"). procesarNotificacionBancaria
  // espera `packageName` — se traduce aquí, sin tocar esa función.
  await procesarNotificacionBancaria({
    packageName: datos.app,
    title: datos.title,
    text: datos.text,
    bigText: datos.bigText,
  });
}