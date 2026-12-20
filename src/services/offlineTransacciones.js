// Servicio de transacciones — 100% local (SQLite).
//
// Nota histórica: este archivo antes guardaba todas las transacciones
// como un solo array JSON en AsyncStorage (Paso 1 de la refactorización).
// Cada crear/editar/eliminar leía y reescribía TODO el array. Ahora usa
// una tabla SQLite (ver src/services/db.js) para que cada operación toque
// solo la fila que cambia. La migración de los datos viejos es automática
// y transparente — pasa una sola vez, la primera vez que se abre la app
// después de este cambio.
//
// IMPORTANTE: la forma pública de listar/crear/actualizar/eliminar (y la
// forma de los objetos que devuelven, { data: ... }) es EXACTAMENTE la
// misma que antes a propósito, para que los 7 archivos que importan este
// servicio (EntradaRapida, TransaccionItem, HomeScreen,
// AgregarTransaccionScreen, ConfiguracionScreen, TodasTransaccionesScreen,
// restablecer.js) no necesiten ningún cambio.
import { obtenerDb } from './db';
import { generarId } from '../utils/ids';

function filaAObjeto(fila) {
  return {
    id: fila.id,
    monto: fila.monto,
    descripcion: fila.descripcion,
    tipo: fila.tipo,
    fecha: fila.fecha,
    hora: fila.hora,
    categoria: fila.categoria_nombre
      ? { nombre: fila.categoria_nombre, icono: fila.categoria_icono }
      : null,
    categoriaId: fila.categoria_id,
    usuarioId: fila.usuario_id,
    metodoPago: fila.metodo_pago,
    fuente: fila.fuente,
    reciboUri: fila.recibo_uri,
    bolsilloId: fila.bolsillo_id,
    bolsilloNombre: fila.bolsillo_nombre,
    creadoEn: fila.creado_en,
  };
}

// El parámetro usuarioId se conserva por compatibilidad de firma con el
// resto de la app (que lo sigue pasando), aunque ya no se usa para nada
// desde que la app dejó de tener múltiples usuarios/backend.
export async function listar(_usuarioId) {
  const db = await obtenerDb();
  // Más reciente primero — el índice en fecha ayuda aquí también, pero
  // el orden real es por creado_en (igual que en la versión anterior).
  const filas = await db.getAllAsync('SELECT * FROM transacciones ORDER BY creado_en DESC');
  return { data: filas.map(filaAObjeto) };
}

export async function crear(dto, categoriaObj) {
  const db = await obtenerDb();
  const id = generarId('tx-');
  const creadoEn = Date.now();

  await db.runAsync(
    `INSERT INTO transacciones
      (id, monto, descripcion, tipo, fecha, hora, categoria_nombre, categoria_icono, categoria_id, usuario_id, metodo_pago, fuente, recibo_uri, bolsillo_id, bolsillo_nombre, creado_en)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      Number(dto.monto) || 0,
      dto.descripcion ?? null,
      dto.tipo,
      dto.fecha,
      dto.hora ?? null,
      categoriaObj?.nombre ?? null,
      categoriaObj?.icono ?? null,
      dto.categoriaId ?? null,
      dto.usuarioId ?? null,
      dto.metodoPago ?? null,
      dto.fuente ?? null,
      dto.reciboUri ?? null,
      dto.bolsilloId ?? null,
      dto.bolsilloNombre ?? null,
      creadoEn,
    ]
  );

  // El saldo del bolsillo (si tiene) no se toca aquí: bolsillos.js lo
  // calcula a partir de las transacciones, así que ya incluye esta.

  return {
    data: {
      ...dto,
      id,
      categoria: categoriaObj || null,
      creadoEn,
    },
  };
}

// `categoriaObj` ({ nombre, icono }) es la categoría elegida al editar. Antes
// solo se guardaba categoria_id y la lista seguía mostrando el nombre y el
// ícono viejos. Si no se pasa, se conserva la categoría que ya tenía.
export async function actualizar(id, dto, categoriaObj) {
  const db = await obtenerDb();
  const filaExistente = await db.getFirstAsync('SELECT * FROM transacciones WHERE id = ?', [id]);
  if (!filaExistente) {
    throw new Error('No se encontró la transacción a editar.');
  }
  const existente = filaAObjeto(filaExistente);
  const categoria = categoriaObj?.nombre ? categoriaObj : existente.categoria;
  const actualizada = { ...existente, ...dto, categoria, id };

  await db.runAsync(
    `UPDATE transacciones SET
      monto = ?, descripcion = ?, tipo = ?, fecha = ?, hora = ?,
      categoria_nombre = ?, categoria_icono = ?,
      categoria_id = ?, usuario_id = ?, metodo_pago = ?, fuente = ?, recibo_uri = ?,
      bolsillo_id = ?, bolsillo_nombre = ?
     WHERE id = ?`,
    [
      Number(actualizada.monto) || 0,
      actualizada.descripcion ?? null,
      actualizada.tipo,
      actualizada.fecha,
      actualizada.hora ?? null,
      categoria?.nombre ?? null,
      categoria?.icono ?? null,
      actualizada.categoriaId ?? null,
      actualizada.usuarioId ?? null,
      actualizada.metodoPago ?? null,
      actualizada.fuente ?? null,
      actualizada.reciboUri ?? null,
      actualizada.bolsilloId ?? null,
      actualizada.bolsilloNombre ?? null,
      id,
    ]
  );

  // El saldo del bolsillo (viejo o nuevo) se recalcula solo desde las
  // transacciones (ver bolsillos.js), así que no hay nada más que ajustar.
  return { data: actualizada };
}

export async function eliminar(id) {
  const db = await obtenerDb();

  // El saldo del bolsillo se recalcula solo desde las transacciones
  // (ver bolsillos.js): al borrar la fila, deja de contar.
  await db.runAsync('DELETE FROM transacciones WHERE id = ?', [id]);
}