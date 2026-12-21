import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { obtenerPresupuestos } from './presupuestos';
import { obtenerDb } from './db';
import { pedirPermisoNotificaciones } from './notificaciones';
import { formatearDinero as formatear } from '../utils/moneda';

// Avisos de presupuesto: cuando un gasto hace que una categoría llegue al
// 80 % de su límite del mes, o lo pase, llega una notificación. Cada nivel
// se avisa una sola vez por categoría y por mes.

export const NIVELES = [80, 100];

// 0, 80 o 100 según cuánto del límite se ha gastado.
export function nivelAviso(gastado, limite) {
  if (!(limite > 0)) return 0;
  const pct = (gastado / limite) * 100;
  let nivel = 0;
  for (const n of NIVELES) if (pct >= n) nivel = n;
  return nivel;
}

// Decide qué avisar. Devuelve los avisos nuevos y el estado actualizado.
// Si una categoría baja de nivel (porque subiste el límite o borraste un
// gasto), se olvida el aviso para que pueda volver a llegar después.
export function evaluarAvisos(presupuestos, gastado, avisados) {
  const avisos = [];
  const nuevos = {};
  for (const [categoria, limite] of Object.entries(presupuestos)) {
    const total = gastado[categoria] || 0;
    const nivel = nivelAviso(total, Number(limite));
    const previo = avisados[categoria] || 0;
    if (nivel > previo) avisos.push({ categoria, nivel, gastado: total, limite: Number(limite) });
    nuevos[categoria] = nivel;
  }
  return { avisos, avisados: nuevos };
}

export function textoAviso({ categoria, nivel, gastado, limite }) {
  if (nivel >= 100) {
    const exceso = gastado - limite;
    if (exceso <= 0) {
      return {
        title: `Llegaste al límite de ${categoria}`,
        body: `Ya gastaste los ${formatear(limite)} que tenías para este mes.`,
      };
    }
    return {
      title: `Te pasaste del presupuesto de ${categoria}`,
      body: `Llevas ${formatear(gastado)} de ${formatear(limite)} este mes: ${formatear(exceso)} de más.`,
    };
  }
  return {
    title: `Vas en el ${Math.floor((gastado / limite) * 100)} % de ${categoria}`,
    body: `Llevas ${formatear(gastado)} de ${formatear(limite)} este mes. Te quedan ${formatear(limite - gastado)}.`,
  };
}

function mesActual(hoy = new Date()) {
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
}

export async function estanActivosAvisosPresupuesto() {
  return (await AsyncStorage.getItem(STORAGE_KEYS.AVISOS_PRESUPUESTO_ACTIVO)) !== 'false';
}

export async function guardarAvisosPresupuestoActivos(activo) {
  if (activo && !(await pedirPermisoNotificaciones())) return false;
  await AsyncStorage.setItem(STORAGE_KEYS.AVISOS_PRESUPUESTO_ACTIVO, activo ? 'true' : 'false');
  return true;
}

async function gastadoPorCategoria(mes) {
  const db = await obtenerDb();
  const filas = await db.getAllAsync(
    `SELECT categoria_nombre as nombre, SUM(ABS(monto)) as total FROM transacciones
     WHERE tipo = 'GASTO' AND fecha LIKE ?
     GROUP BY categoria_nombre`,
    [`${mes}%`]
  );
  const res = {};
  for (const f of filas) if (f.nombre) res[f.nombre] = Number(f.total) || 0;
  return res;
}

// Se llama después de guardar o editar un gasto y al abrir la app.
// Nunca lanza error: un aviso que falla no debe romper el guardado.
export async function revisarPresupuestos() {
  try {
    if (!(await estanActivosAvisosPresupuesto())) return [];
    const presupuestos = await obtenerPresupuestos();
    if (Object.keys(presupuestos).length === 0) return [];

    const mes = mesActual();
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.AVISOS_PRESUPUESTO_ESTADO);
    const estado = raw ? JSON.parse(raw) : null;
    const avisados = estado?.mes === mes ? { ...estado.avisados } : {};

    // La versión anterior guardaba una marca por categoría cuando se pasaba
    // del límite; se respeta para no repetir ese aviso este mes.
    if (estado?.mes !== mes) {
      for (const categoria of Object.keys(presupuestos)) {
        const viejo = await AsyncStorage.getItem(`ALERTA_PRESUPUESTO_${categoria}_${mes}`);
        if (viejo) avisados[categoria] = 100;
      }
    }

    const gastado = await gastadoPorCategoria(mes);
    const resultado = evaluarAvisos(presupuestos, gastado, avisados);

    for (const aviso of resultado.avisos) {
      await Notifications.scheduleNotificationAsync({
        // Mismo id por categoría: el aviso del 100 % reemplaza al del 80 %.
        identifier: `presupuesto-${aviso.categoria}`,
        content: textoAviso(aviso),
        trigger: null,
      });
    }

    await AsyncStorage.setItem(
      STORAGE_KEYS.AVISOS_PRESUPUESTO_ESTADO,
      JSON.stringify({ mes, avisados: resultado.avisados })
    );
    return resultado.avisos;
  } catch (e) {
    console.log('No se pudieron revisar los presupuestos:', e?.message);
    return [];
  }
}
