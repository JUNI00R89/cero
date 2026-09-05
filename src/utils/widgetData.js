// Datos para el widget de Android "Gastado hoy".
//
// Este archivo corre en un proceso/contexto separado de la app principal
// (el widget task handler de Android, una Headless JS task), así que NO
// puede importar directamente offlineTransacciones.js (usa hooks/contexto
// de React de la app) ni ThemeContext.js (también usa React Context). Por
// eso lee AsyncStorage y SQLite directamente — pero SIEMPRE usando los
// módulos compartidos (STORAGE_KEYS, fechas.js, COLORES_ACENTO) para que
// nunca vuelva a desincronizarse de lo que muestra la app.
//
// Devuelve dos cosas separadas, igual que en el diseño del widget:
//  - El gasto de HOY (sección izquierda, sin cambios de alcance).
//  - El progreso de gasto de ESTA SEMANA contra un límite semanal (sección
//    nueva, barra de progreso). Como todavía no existe un "límite
//    semanal" configurable en Ajustes, se calcula automáticamente sumando
//    todos los presupuestos mensuales por categoría (STORAGE_KEYS.PRESUPUESTOS)
//    y dividiendo entre ~4.33 semanas por mes (52 semanas / 12 meses). Si
//    el usuario no tiene ningún presupuesto configurado, el límite es 0 y
//    la barra se muestra vacía (no llena) en vez de asumir que va "bien".
import AsyncStorage from '@react-native-async-storage/async-storage';
import { obtenerDb } from '../services/db';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { COLORES_ACENTO } from '../constants/coloresAcento';
import { fechaLocalHoy, diaSemanaLocal, inicioSemanaLocal } from './fechas';

const SEMANAS_POR_MES = 52 / 12;

async function obtenerColorAcento() {
  const colorKey = await AsyncStorage.getItem(STORAGE_KEYS.THEME_COLOR);
  const color = COLORES_ACENTO.find((c) => c.key === colorKey) || COLORES_ACENTO[0];
  // El widget usa fondo oscuro fijo, así que siempre toma la variante "dark"
  // del color elegido (la misma que ve el usuario cuando la app está en
  // modo oscuro).
  return color.dark;
}

async function obtenerLimiteSemanal() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.PRESUPUESTOS);
    const presupuestos = raw ? JSON.parse(raw) : {};
    const totalMensual = Object.values(presupuestos).reduce(
      (acc, limite) => acc + (Number(limite) || 0),
      0
    );
    return totalMensual / SEMANAS_POR_MES;
  } catch {
    return 0;
  }
}

export async function calcularDatosWidget() {
  const db = await obtenerDb();
  const hoy = fechaLocalHoy();
  const inicioSemana = inicioSemanaLocal();

  const resumenHoy = await db.getFirstAsync(
    `SELECT COALESCE(SUM(monto), 0) as total, COUNT(*) as cantidad
     FROM transacciones WHERE tipo = 'GASTO' AND fecha = ?`,
    [hoy]
  );
  const resumenSemana = await db.getFirstAsync(
    `SELECT COALESCE(SUM(monto), 0) as total
     FROM transacciones WHERE tipo = 'GASTO' AND fecha >= ? AND fecha <= ?`,
    [inicioSemana, hoy]
  );
  const resumenTotal = await db.getFirstAsync(
    'SELECT COUNT(*) as cantidad FROM transacciones'
  );

  const limiteSemanal = await obtenerLimiteSemanal();
  const gastoSemana = resumenSemana.total;
  // Sin límite configurado -> barra vacía, no "llena" (no asumir que va bien).
  const progresoSemana = limiteSemanal > 0
    ? Math.min(gastoSemana / limiteSemanal, 1)
    : 0;

  const colorAcento = await obtenerColorAcento();

  return {
    total: resumenHoy.total,
    totalRegistros: resumenTotal.cantidad,
    registrosHoy: resumenHoy.cantidad,
    hoy,
    diaLabel: diaSemanaLocal().toUpperCase(),
    gastoSemana,
    limiteSemanal,
    progresoSemana,
    colorAcento,
  };
}
