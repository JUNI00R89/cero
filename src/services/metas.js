// Metas de ahorro: el usuario puede tener varias a la vez (viaje,
// emergencias, celular nuevo...), cada una con su monto objetivo, fecha
// límite y su propia lista de aportes.
//
// Se siguen guardando bajo la misma key de siempre (META_AHORRO_V1). Antes
// esa key guardaba UN solo objeto { nombre, montoObjetivo, fechaLimite,
// aportes }; ahora guarda un ARRAY de metas. leerTodas() acepta los dos
// formatos: si encuentra el formato viejo lo convierte en una lista de una
// sola meta y la reescribe. Así no se pierde la meta de nadie al actualizar,
// y restaurar un backup viejo también sigue funcionando.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { generarId } from '../utils/ids';

const KEY = STORAGE_KEYS.META_AHORRO;

function nuevoId() {
  return generarId('meta-');
}

async function leerTodas() {
  let raw;
  try {
    raw = await AsyncStorage.getItem(KEY);
  } catch {
    return [];
  }
  if (!raw) return [];

  let valor;
  try {
    valor = JSON.parse(raw);
  } catch {
    return [];
  }

  if (Array.isArray(valor)) return valor;

  // Formato viejo: una sola meta como objeto. Se migra a lista.
  if (valor && typeof valor === 'object') {
    const migrada = [{ id: nuevoId(), aportes: [], ...valor }];
    await guardarTodas(migrada);
    return migrada;
  }
  return [];
}

async function guardarTodas(lista) {
  await AsyncStorage.setItem(KEY, JSON.stringify(lista));
}

export async function obtenerMetas() {
  return leerTodas();
}

// `tipo` es opcional: 'emergencia' marca el fondo de emergencia creado
// desde la sugerencia (ver recomendaciones.js); las demás metas no lo llevan.
export async function crearMeta({ nombre, montoObjetivo, fechaLimite, tipo }) {
  const lista = await leerTodas();
  const nueva = {
    id: nuevoId(),
    nombre,
    montoObjetivo,
    fechaLimite,
    ...(tipo ? { tipo } : {}),
    aportes: [],
    creadoEn: Date.now(),
  };
  const actualizada = [...lista, nueva];
  await guardarTodas(actualizada);
  return actualizada;
}

export async function registrarAporte(metaId, monto) {
  const lista = await leerTodas();
  const meta = lista.find((m) => m.id === metaId);
  if (!meta) throw new Error('La meta ya no existe');
  meta.aportes = [...(meta.aportes || []), { monto, fecha: new Date().toISOString() }];
  await guardarTodas(lista);
  return lista;
}

export async function eliminarMeta(metaId) {
  const lista = await leerTodas();
  const actualizada = lista.filter((m) => m.id !== metaId);
  await guardarTodas(actualizada);
  return actualizada;
}
