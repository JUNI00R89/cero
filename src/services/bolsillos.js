// Bolsillos (sub-cuentas dentro de "Cuenta").
//
// El saldo de un bolsillo NO se guarda: se calcula cada vez como
//   saldoInicial + ingresos del bolsillo − gastos del bolsillo
// leyendo las transacciones de SQLite. Antes se guardaba el saldo y se
// le sumaba/restaba en un segundo paso al crear, editar o borrar una
// transacción; si ese segundo paso fallaba, el saldo quedaba desfasado
// para siempre. Ahora no hay nada que se pueda desincronizar.
//
// Cuando el usuario escribe el saldo a mano (al crear o editar), se guarda
// el saldoInicial que hace falta para que el saldo calculado dé justo ese
// número. Los bolsillos viejos (que solo tenían `saldo`) se migran solos
// la primera vez que se leen, con la misma cuenta.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { generarId } from '../utils/ids';
import { obtenerDb } from './db';

const KEY = STORAGE_KEYS.BOLSILLOS;

async function leerGuardados() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.log('Error leyendo bolsillos:', e.message);
    return [];
  }
}

// Se guarda sin el campo `saldo` (es calculado).
async function guardar(lista) {
  const limpia = lista.map(({ saldo, ...resto }) => resto);
  await AsyncStorage.setItem(KEY, JSON.stringify(limpia));
}

// { [bolsilloId]: ingresos − gastos } de todas las transacciones.
async function movimientosPorBolsillo() {
  const db = await obtenerDb();
  const filas = await db.getAllAsync(
    `SELECT bolsillo_id AS id,
            COALESCE(SUM(CASE WHEN tipo = 'INGRESO' THEN monto ELSE -monto END), 0) AS neto
     FROM transacciones WHERE bolsillo_id IS NOT NULL GROUP BY bolsillo_id`
  );
  const mapa = {};
  filas.forEach((f) => { mapa[f.id] = Number(f.neto) || 0; });
  return mapa;
}

export async function obtenerBolsillos() {
  const [guardados, movimientos] = await Promise.all([leerGuardados(), movimientosPorBolsillo()]);

  let hayQueMigrar = false;
  const lista = guardados.map((b) => {
    const mov = movimientos[b.id] || 0;
    if (b.saldoInicial === undefined) {
      // Formato viejo: `saldo` ya incluía el efecto de sus transacciones.
      hayQueMigrar = true;
      const saldoInicial = (Number(b.saldo) || 0) - mov;
      return { ...b, saldoInicial, saldo: saldoInicial + mov };
    }
    return { ...b, saldo: (Number(b.saldoInicial) || 0) + mov };
  });

  if (hayQueMigrar) await guardar(lista);
  return lista;
}

export async function crearBolsillo({ nombre, banco, saldo }) {
  const lista = await obtenerBolsillos();
  const nuevo = {
    id: generarId('bolsillo-'),
    nombre: nombre.trim(),
    banco,
    // Un bolsillo nuevo no tiene transacciones, así que el saldo inicial
    // es el saldo que escribió el usuario.
    saldoInicial: Number(saldo) || 0,
    saldo: Number(saldo) || 0,
  };
  await guardar([...lista, nuevo]);
  return nuevo;
}

export async function editarBolsillo(id, cambios) {
  const lista = await obtenerBolsillos();
  const actualizada = lista.map((b) => {
    if (b.id !== id) return b;
    const editado = { ...b, ...cambios };
    if (cambios.saldo !== undefined) {
      // El usuario fijó el saldo actual a mano: se ajusta el saldo inicial
      // para que el calculado dé exactamente ese número.
      const nuevoSaldo = Number(cambios.saldo) || 0;
      const movimientos = (Number(b.saldo) || 0) - (Number(b.saldoInicial) || 0);
      editado.saldoInicial = nuevoSaldo - movimientos;
      editado.saldo = nuevoSaldo;
    } else {
      editado.saldo = b.saldo;
    }
    return editado;
  });
  await guardar(actualizada);
  return actualizada.find((b) => b.id === id);
}

export async function eliminarBolsillo(id) {
  const lista = await obtenerBolsillos();
  await guardar(lista.filter((b) => b.id !== id));
}
