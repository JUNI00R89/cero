import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

function escaparCSV(valor) {
  const str = String(valor ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function exportarTransaccionesCSV(transacciones) {
  const encabezado = ['Fecha', 'Tipo', 'Descripción', 'Categoría', 'Monto'];

  const filas = transacciones.map((t) => [
    t.fecha,
    t.tipo === 'GASTO' ? 'Gasto' : 'Ingreso',
    t.descripcion,
    t.categoria?.nombre || '',
    t.monto,
  ]);

  const contenido = [encabezado, ...filas]
    .map((fila) => fila.map(escaparCSV).join(','))
    .join('\n');

  const nombreArchivo = `transacciones_${new Date().toISOString().split('T')[0]}.csv`;
  const ruta = FileSystem.documentDirectory + nombreArchivo;

  await FileSystem.writeAsStringAsync(ruta, contenido, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const disponible = await Sharing.isAvailableAsync();
  if (disponible) {
    await Sharing.shareAsync(ruta, {
      mimeType: 'text/csv',
      dialogTitle: 'Exportar transacciones',
      UTI: 'public.comma-separated-values-text',
    });
  } else {
    throw new Error('Compartir no está disponible en este dispositivo');
  }
}