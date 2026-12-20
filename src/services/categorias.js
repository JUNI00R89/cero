import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { generarId } from '../utils/ids';

const KEY = STORAGE_KEYS.CATEGORIAS_PERSONALIZADAS;

export const CATEGORIAS_BASE = [
  { id: 1, nombre: 'Comida',          icono: 'coffee' },
  { id: 2, nombre: 'Transporte',      icono: 'truck' },
  { id: 3, nombre: 'Entretenimiento', icono: 'film' },
  { id: 4, nombre: 'Salud',           icono: 'heart' },
  { id: 5, nombre: 'Hogar',           icono: 'home' },
  { id: 6, nombre: 'Otro',            icono: 'tag' },
];

// Íconos Feather válidos y con sentido para categorías de gasto
export const ICONOS_DISPONIBLES = [
  'shopping-bag', 'shopping-cart', 'gift', 'book', 'music', 'camera',
  'tool', 'briefcase', 'umbrella', 'star', 'coffee', 'truck', 'film',
  'home', 'tag', 'dollar-sign', 'credit-card', 'smartphone', 'wifi',
  'scissors', 'zap', 'anchor', 'award', 'feather', 'heart',
];

async function obtenerPersonalizadas() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.log('Error leyendo categorías personalizadas:', e.message);
    return [];
  }
}

export async function obtenerCategorias() {
  const personalizadas = await obtenerPersonalizadas();
  return [...CATEGORIAS_BASE, ...personalizadas];
}

export async function crearCategoria(nombre, icono) {
  const personalizadas = await obtenerPersonalizadas();
  const nueva = {
    id: generarId('custom_'),
    nombre: nombre.trim(),
    icono,
    personalizada: true,
  };
  const actualizada = [...personalizadas, nueva];
  await AsyncStorage.setItem(KEY, JSON.stringify(actualizada));
  return nueva;
}

export async function eliminarCategoria(id) {
  const personalizadas = await obtenerPersonalizadas();
  const actualizada = personalizadas.filter((c) => c.id !== id);
  await AsyncStorage.setItem(KEY, JSON.stringify(actualizada));
  return actualizada;
}