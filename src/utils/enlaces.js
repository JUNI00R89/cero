import * as Application from 'expo-application';

// Enlaces que solo abre ESTA copia de la app. 'cero://' lo comparten Cero,
// Cero 2 y Cero Dev, así que Android podría abrir otra; el identificador
// (com.frank.ceroapp, .dos, .dev) es distinto en cada una y también está
// registrado como esquema en el AndroidManifest.
export const ESQUEMA_PROPIO = `${Application.applicationId ?? 'cero'}://`;

export const enlacePropio = (ruta) => ESQUEMA_PROPIO + ruta;
