import { registerRootComponent } from 'expo';
import { AppRegistry } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { RNAndroidNotificationListenerHeadlessJsName } from 'react-native-android-notification-listener';

import App from './App';
import { widgetTaskHandler } from './widget-task-handler';
import notificationTaskHandler from './notification-task-handler';

registerWidgetTaskHandler(widgetTaskHandler);

// Registra el Headless Task del detector de pagos. El nombre DEBE ser
// exactamente RNAndroidNotificationListenerHeadlessJsName (constante que
// exporta la librería) — es lo que Android busca al despertar la tarea
// cuando llega una notificación con la app cerrada.
AppRegistry.registerHeadlessTask(
  RNAndroidNotificationListenerHeadlessJsName,
  () => notificationTaskHandler
);

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);