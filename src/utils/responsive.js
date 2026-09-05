import { Dimensions, PixelRatio } from 'react-native';

const { width, height } = Dimensions.get('window');

// Ancho de referencia: iPhone estándar (375pt)
const BASE_WIDTH = 375;

export function escalarAncho(tamano) {
  return (width / BASE_WIDTH) * tamano;
}

export function escalarFuente(tamano) {
  const nuevoTamano = escalarAncho(tamano);
  return Math.round(PixelRatio.roundToNearestPixel(nuevoTamano));
}

export const esTablet = width >= 768;
export const esPantallaChica = width < 360;
export const anchoVentana = width;
export const altoVentana = height;

// Columnas dinámicas para grids (categorías, colores, etc.)
export function columnasSegunAncho(anchoItemDeseado, gap = 8, paddingHorizontal = 32) {
  const disponible = width - paddingHorizontal;
  const columnas = Math.floor(disponible / (anchoItemDeseado + gap));
  return Math.max(columnas, 2);
}