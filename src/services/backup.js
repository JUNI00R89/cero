// Backup y restauración de datos locales — la única forma de no perder
// todo si el usuario cambia de celular, lo pierde, o lo resetea de
// fábrica. Empaqueta TODO lo que vive en AsyncStorage (las mismas keys
// que restablecer.js considera "datos de usuario") más todas las
// transacciones de SQLite, en un solo archivo .json que se puede
// compartir a donde el usuario quiera (Drive, correo, WhatsApp a sí
// mismo, etc.) y volver a importar después.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { listar } from './offlineTransacciones';
import { obtenerDb } from './db';

// 2: incluye los retos de ahorro.
const VERSION_BACKUP = 2;

// Mismas keys que restablecer.js borra al "Restablecer todos los datos"
// — son exactamente los datos "de usuario" que tiene sentido respaldar.
const KEYS_A_RESPALDAR = [
  STORAGE_KEYS.RECORDATORIOS,
  STORAGE_KEYS.META_AHORRO,
  STORAGE_KEYS.PRESUPUESTOS,
  STORAGE_KEYS.DEUDAS,
  STORAGE_KEYS.DATOS_PAGO,
  STORAGE_KEYS.CATEGORIAS_PERSONALIZADAS,
  STORAGE_KEYS.GASTOS_FIJOS,
  STORAGE_KEYS.BOLSILLOS,
  STORAGE_KEYS.USUARIO_NOMBRE,
  STORAGE_KEYS.RETOS,
];

async function leerAsyncStorageParaBackup() {
  const datos = {};
  for (const key of KEYS_A_RESPALDAR) {
    const raw = await AsyncStorage.getItem(key);
    if (raw !== null) datos[key] = raw; // se guarda tal cual (ya es JSON string)
  }
  return datos;
}

export async function generarBackup() {
  // Limpieza: los backups anteriores generados por la app se quedan en
  // documentDirectory para siempre si no se borran — evita que se
  // acumule espacio con copias viejas cada vez que el usuario genera una
  // nueva.
  try {
    const archivos = await FileSystem.readDirectoryAsync(FileSystem.documentDirectory);
    const viejos = archivos.filter((f) => f.startsWith('cero_backup_') && f.endsWith('.json'));
    await Promise.all(
      viejos.map((f) => FileSystem.deleteAsync(FileSystem.documentDirectory + f, { idempotent: true }))
    );
  } catch (e) {
    console.log('No se pudieron limpiar backups anteriores:', e.message);
  }

  const [asyncStorageData, transaccionesRes] = await Promise.all([
    leerAsyncStorageParaBackup(),
    listar(1),
  ]);

  const backup = {
    version: VERSION_BACKUP,
    generadoEn: new Date().toISOString(),
    app: 'Cero',
    asyncStorage: asyncStorageData,
    transacciones: transaccionesRes.data,
  };

  const nombreArchivo = `cero_backup_${new Date().toISOString().split('T')[0]}.json`;
  const ruta = FileSystem.documentDirectory + nombreArchivo;

  await FileSystem.writeAsStringAsync(ruta, JSON.stringify(backup), {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const disponible = await Sharing.isAvailableAsync();
  if (!disponible) {
    throw new Error('Compartir no está disponible en este dispositivo');
  }

  await Sharing.shareAsync(ruta, {
    mimeType: 'application/json',
    dialogTitle: 'Guardar copia de seguridad de Cero',
    UTI: 'public.json',
  });

  return { cantidadTransacciones: transaccionesRes.data.length };
}

// Lee y valida un archivo elegido por el usuario, sin aplicar nada
// todavía — así la pantalla puede mostrar "vamos a restaurar X
// transacciones del [fecha]" antes de pedir confirmación final.
export async function leerBackupDesdeArchivo() {
  const resultado = await DocumentPicker.getDocumentAsync({
    // Antes: type: 'application/json'. Android no siempre registra ese
    // MIME exacto en archivos .json que llegaron por otra vía (WhatsApp,
    // Drive, movidos a mano) — muchos quedan como
    // 'application/octet-stream' o similar, y el selector los mostraba
    // apagados/no seleccionables. Aceptamos cualquier archivo aquí; la
    // validación real (JSON.parse + forma esperada) sigue pasando justo
    // debajo, así que no se vuelve menos seguro, solo menos quisquilloso
    // con el MIME.
    type: '*/*',
    copyToCacheDirectory: true,
  });

  if (resultado.canceled) return null;

  const archivo = resultado.assets[0];
  const contenido = await FileSystem.readAsStringAsync(archivo.uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  let backup;
  try {
    backup = JSON.parse(contenido);
  } catch (e) {
    throw new Error('El archivo no es una copia de seguridad válida de Cero.');
  }

  if (!backup || typeof backup !== 'object' || !Array.isArray(backup.transacciones)) {
    throw new Error('El archivo no tiene el formato esperado de una copia de seguridad de Cero.');
  }

  return backup;
}

// Aplica un backup ya leído/validado: BORRA los datos actuales y los
// reemplaza por completo con los del backup. Se hace así (no
// "fusionar") para que el resultado sea predecible: después de
// restaurar, la app queda exactamente como estaba cuando se generó esa
// copia, sin riesgo de transacciones duplicadas ni presupuestos
// mezclados entre lo viejo y lo nuevo.
export async function restaurarBackup(backup) {
  // Validación de todo el archivo ANTES de tocar cualquier dato real —
  // un backup corrupto, viejo o editado a mano no debe llegar a borrar
  // nada si le falta algo esencial a alguna transacción (columnas NOT
  // NULL en SQLite: id, tipo, fecha, monto).
  if (!backup || !Array.isArray(backup.transacciones)) {
    throw new Error('El archivo no tiene el formato esperado de una copia de seguridad.');
  }
  for (const t of backup.transacciones) {
    const faltaAlgo =
      !t.id || !t.tipo || !t.fecha || t.monto === undefined || t.monto === null;
    if (faltaAlgo) {
      throw new Error('El archivo de respaldo tiene transacciones incompletas y no se puede restaurar de forma segura.');
    }
  }

  // Snapshot de lo que hay ahora mismo en AsyncStorage, para poder
  // devolverlo tal cual si algo falla a mitad de la restauración — nunca
  // queremos dejar al usuario con los datos originales borrados y la
  // restauración a medias.
  const snapshotPrevio = await leerAsyncStorageParaBackup();

  // Las copias de la versión 1 no guardaban los retos: al restaurar una, se
  // conservan los actuales en vez de borrarlos sin tener con qué reemplazarlos.
  const traeRetos = Number(backup.version) >= 2;
  const keysAReemplazar = KEYS_A_RESPALDAR.filter((k) => traeRetos || k !== STORAGE_KEYS.RETOS);

  try {
    await AsyncStorage.multiRemove(keysAReemplazar);
    const entradas = Object.entries(backup.asyncStorage || {});
    for (const [key, valor] of entradas) {
      await AsyncStorage.setItem(key, valor);
    }

    const db = await obtenerDb();
    // DELETE e INSERTs viven dentro de la MISMA transacción de SQLite:
    // si cualquier INSERT falla a mitad del loop, SQLite revierte
    // automáticamente también el DELETE — la tabla nunca queda vacía
    // "a medias".
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM transacciones');
      for (const t of backup.transacciones) {
        await db.runAsync(
          `INSERT OR IGNORE INTO transacciones
            (id, monto, descripcion, tipo, fecha, hora, categoria_nombre, categoria_icono, categoria_id, usuario_id, metodo_pago, fuente, recibo_uri, bolsillo_id, bolsillo_nombre, creado_en)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
            t.bolsilloId ?? null,
            t.bolsilloNombre ?? null,
            t.creadoEn ?? Date.now(),
          ]
        );
      }
    });
  } catch (error) {
    // Algo falló a mitad de la restauración de AsyncStorage (SQLite ya
    // se protegió solo arriba, gracias a withTransactionAsync). Devolvemos
    // AsyncStorage exactamente al estado que tenía antes de empezar.
    await AsyncStorage.multiRemove(KEYS_A_RESPALDAR);
    for (const [key, valor] of Object.entries(snapshotPrevio)) {
      await AsyncStorage.setItem(key, valor);
    }
    throw new Error(
      'No se pudo restaurar la copia de seguridad. Tus datos originales no se modificaron. Detalle: ' + error.message
    );
  }

  return { cantidadTransacciones: backup.transacciones.length };
}