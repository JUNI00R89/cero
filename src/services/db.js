// Única fuente de verdad para la base de datos SQLite de transacciones.
//
// Antes las transacciones vivían en un solo array JSON guardado bajo
// STORAGE_KEYS.TX_CACHE en AsyncStorage: cada crear/editar/eliminar leía
// TODO el array, lo modificaba en memoria, y reescribía TODO el array de
// nuevo. Con pocas transacciones no se nota, pero con miles (años de uso
// diario) cada guardado se vuelve cada vez más lento.
//
// Ahora las transacciones viven en una tabla SQLite normal, con un índice
// por fecha y por categoría — que es justo como HomeScreen, GraficoGastos,
// PresupuestosResumen, GastoHormiga, ResumenSemanal, widgetData y
// TodasTransaccionesScreen las consultan (agrupadas/filtradas por fecha o
// categoría).
//
// Este archivo también migra, UNA SOLA VEZ, los datos viejos de
// AsyncStorage a la tabla nueva. Regla de seguridad: la key vieja de
// AsyncStorage (TX_CACHE) solo se borra DESPUÉS de confirmar que todo se
// insertó bien en SQLite — nunca antes. Si algo falla a mitad de camino,
// el próximo arranque vuelve a intentar la migración desde cero (y
// "INSERT OR IGNORE" evita duplicar filas que ya habían quedado
// insertadas en un intento anterior).
//
// SQLite es un archivo local en el celular, igual que AsyncStorage — no
// es un servidor, no necesita conexión a internet.
//
// Este módulo lo usan tanto la app principal como el widget de Android
// (que corre como una Headless JS task, no un proceso separado de
// verdad — por eso puede acceder a módulos nativos como expo-sqlite, tal
// como ya accedía a AsyncStorage antes de esta migración).

import * as SQLite from 'expo-sqlite';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';

const NOMBRE_ARCHIVO_DB = 'wallet.db';

let dbPromise = null;

async function crearTablaYIndices(db) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS transacciones (
      id TEXT PRIMARY KEY NOT NULL,
      monto REAL NOT NULL,
      descripcion TEXT,
      tipo TEXT NOT NULL,
      fecha TEXT NOT NULL,
      hora TEXT,
      categoria_nombre TEXT,
      categoria_icono TEXT,
      categoria_id INTEGER,
      usuario_id INTEGER,
      metodo_pago TEXT,
      fuente TEXT,
      recibo_uri TEXT,
      creado_en INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_transacciones_fecha ON transacciones(fecha);
    CREATE INDEX IF NOT EXISTS idx_transacciones_categoria ON transacciones(categoria_nombre);
  `);
}

// Agrega columnas nuevas a una tabla que ya existía antes de que existieran
// esas columnas (SQLite no tiene "ADD COLUMN IF NOT EXISTS" nativo, así que
// se revisa manualmente con PRAGMA table_info antes de intentar el ALTER).
async function asegurarColumnasBolsillo(db) {
  const columnas = await db.getAllAsync('PRAGMA table_info(transacciones)');
  const nombres = columnas.map((c) => c.name);
  if (!nombres.includes('bolsillo_id')) {
    await db.execAsync('ALTER TABLE transacciones ADD COLUMN bolsillo_id TEXT');
  }
  if (!nombres.includes('bolsillo_nombre')) {
    await db.execAsync('ALTER TABLE transacciones ADD COLUMN bolsillo_nombre TEXT');
  }
}

async function migrarDesdeAsyncStorageSiHaceFalta(db) {
  const yaMigrado = await AsyncStorage.getItem(STORAGE_KEYS.SQLITE_MIGRADO);
  if (yaMigrado === '1') return;

  const raw = await AsyncStorage.getItem(STORAGE_KEYS.TX_CACHE);
  const listaVieja = raw ? JSON.parse(raw) : [];

  if (listaVieja.length > 0) {
    await db.withTransactionAsync(async () => {
      for (const t of listaVieja) {
        await db.runAsync(
          `INSERT OR IGNORE INTO transacciones
            (id, monto, descripcion, tipo, fecha, hora, categoria_nombre, categoria_icono, categoria_id, usuario_id, metodo_pago, fuente, recibo_uri, creado_en)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            t.id,
            Number(t.monto) || 0,
            t.descripcion ?? null,
            t.tipo,
            t.fecha,
            t.hora ?? null,
            t.categoria?.nombre ?? null,
            t.categoria?.icono ?? null,
            t.categoriaId ?? null,
            t.usuarioId ?? null,
            t.metodoPago ?? null,
            t.fuente ?? null,
            t.reciboUri ?? null,
            t.creadoEn ?? Date.now(),
          ]
        );
      }
    });
  }

  // Confirmar migración ANTES de tocar la key vieja. Si el proceso muere
  // en cualquier punto de arriba, esta línea nunca se ejecuta y en el
  // próximo arranque se reintenta todo desde cero sin perder nada.
  await AsyncStorage.setItem(STORAGE_KEYS.SQLITE_MIGRADO, '1');
  await AsyncStorage.removeItem(STORAGE_KEYS.TX_CACHE);
}

// Devuelve la conexión a la base de datos, abriéndola (y migrando si hace
// falta) solo la primera vez que se pide. Llamadas siguientes reciben la
// misma conexión ya lista.
export async function obtenerDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(NOMBRE_ARCHIVO_DB);
      await crearTablaYIndices(db);
      await asegurarColumnasBolsillo(db);
      await migrarDesdeAsyncStorageSiHaceFalta(db);
      return db;
    })();
  }
  return dbPromise;
}

// Usado solo por "Restablecer todos los datos" (ver restablecer.js).
export async function borrarTodasLasTransacciones() {
  const db = await obtenerDb();
  await db.runAsync('DELETE FROM transacciones');
}
