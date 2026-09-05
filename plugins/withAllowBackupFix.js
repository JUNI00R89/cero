// Config plugin: resuelve el choque de allowBackup entre nuestra app y
// react-native-android-notification-listener (esa librería trae su propio
// AndroidManifest.xml con allowBackup="false", que choca con el
// allowBackup="true" que Expo pone por defecto). Sin esto, el build de
// Android falla en la fase "Manifest merger" con este error exacto:
//
//   Attribute application@allowBackup value=(true) ... is also present at
//   [:react-native-android-notification-listener] ... value=(false)
//
// La solución que sugiere el propio error de Gradle es agregar
// tools:replace="android:allowBackup" al elemento <application> — este
// plugin hace eso automáticamente cada vez que se genera el proyecto
// Android (prebuild / eas build), para no tener que editarlo a mano cada
// vez que se borra y regenera la carpeta android/.
const { withAndroidManifest } = require('@expo/config-plugins');

module.exports = function withAllowBackupFix(config) {
  return withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application?.[0];
    if (!application) return config;

    if (!application.$) application.$ = {};

    // Asegura que el namespace "tools" esté declarado en <manifest>,
    // porque tools:replace no funciona sin él.
    const manifest = config.modResults.manifest;
    if (!manifest.$['xmlns:tools']) {
      manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    }

    const existente = application.$['tools:replace'];
    const necesario = 'android:allowBackup';
    if (!existente) {
      application.$['tools:replace'] = necesario;
    } else if (!existente.split(',').map((s) => s.trim()).includes(necesario)) {
      application.$['tools:replace'] = `${existente},${necesario}`;
    }

    return config;
  });
};