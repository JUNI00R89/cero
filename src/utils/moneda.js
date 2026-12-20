// Formato de dinero para toda la app, en la moneda que el usuario eligió en
// Ajustes.
//
// Todos los montos se guardan en pesos colombianos (COP). Para mostrarlos se
// convierten con la tasa del día (services/tasasCambio) y se escriben con el
// símbolo y los decimales de la moneda elegida. Si la moneda es COP no hay
// conversión y se ve igual que siempre: "$12.500".
//
// Dos formas de usarlo:
//  - En pantallas y componentes: el hook useMoneda() (context/ThemeContext),
//    que se vuelve a dibujar cuando cambias la moneda.
//  - En servicios sin React (notificaciones, consejos, PDF, widgets):
//    formatearDinero(), que usa la moneda y tasas guardadas aquí. La app las
//    configura al abrir (ThemeContext) y el widget las carga con
//    cargarMonedaGuardada() porque corre sin la app abierta.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { convertir, obtenerSimbolo, obtenerTasas } from '../services/tasasCambio';

// Monedas que normalmente se escriben sin decimales.
const SIN_DECIMALES = ['COP', 'JPY', 'ARS'];

let estado = { moneda: 'COP', tasas: null };

export function configurarMoneda(moneda, tasas) {
  estado = { moneda: moneda || 'COP', tasas: tasas ?? estado.tasas };
}

export function monedaActual() {
  return estado.moneda;
}

// Para contextos sin la app abierta (widget de Android): lee la moneda
// guardada y las tasas (caché o respaldo, ver obtenerTasas).
export async function cargarMonedaGuardada() {
  try {
    const moneda = (await AsyncStorage.getItem(STORAGE_KEYS.THEME_MONEDA)) || 'COP';
    const tasas = moneda === 'COP' ? null : await obtenerTasas();
    configurarMoneda(moneda, tasas);
  } catch (e) {
    console.log('No se pudo cargar la moneda guardada:', e.message);
  }
}

// montoCOP: monto en pesos colombianos (como se guarda todo).
// Opciones:
//  - signo: true para anteponer "+" a los positivos ("−" siempre va en los
//    negativos).
//  - decimales: fuerza la cantidad de decimales (si no, 0 para COP/JPY/ARS
//    y 2 para el resto).
//  - moneda / tasas: para formatear con otra moneda que la configurada.
export function formatearDinero(montoCOP, opciones = {}) {
  const moneda = opciones.moneda ?? estado.moneda;
  const tasas = opciones.tasas ?? estado.tasas;
  const n = Number(montoCOP) || 0;

  // Sin tasas todavía (primer arranque sin internet) no se puede convertir:
  // se muestra en COP antes que un número equivocado con otro símbolo.
  const puedeConvertir = moneda === 'COP' || !!tasas?.[moneda];
  const monedaFinal = puedeConvertir ? moneda : 'COP';
  const valor = monedaFinal === 'COP' ? n : convertir(n, 'COP', monedaFinal, tasas);

  const decimales = opciones.decimales ?? (SIN_DECIMALES.includes(monedaFinal) ? 0 : 2);
  const absoluto = Math.abs(valor);
  const texto = absoluto.toLocaleString('es-CO', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });

  // Que un -0,4 redondeado a "0" no salga como "−$0".
  const esCero = Number(absoluto.toFixed(decimales)) === 0;
  const prefijo = valor < 0 && !esCero ? '−' : opciones.signo && !esCero ? '+' : '';
  return `${prefijo}${obtenerSimbolo(monedaFinal)}${texto}`;
}
