import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { formatearDinero as formatear } from './moneda';

function filaHtml(t) {
  const tipoLabel = t.tipo === 'GASTO' ? 'Gasto' : 'Ingreso';
  const signo = t.tipo === 'GASTO' ? '-' : '+';
  return `<tr>
    <td>${t.fecha}</td>
    <td>${tipoLabel}</td>
    <td>${t.descripcion || ''}</td>
    <td>${t.categoria?.nombre || ''}</td>
    <td style="text-align:right">${signo}${formatear(Number(t.monto))}</td>
  </tr>`;
}

export async function exportarTransaccionesPDF(transacciones) {
  const totalGastos = transacciones.filter(t => t.tipo === 'GASTO').reduce((a, t) => a + Number(t.monto), 0);
  const totalIngresos = transacciones.filter(t => t.tipo === 'INGRESO').reduce((a, t) => a + Number(t.monto), 0);
  const balance = totalIngresos - totalGastos;
  const fecha = new Date().toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' });

  const filas = transacciones
    .slice()
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .map(filaHtml)
    .join('');

  const html = `
  <html>
    <head>
      <meta charset="utf-8" />
      <style>
        body { font-family: -apple-system, Helvetica, Arial, sans-serif; padding: 24px; color: #111; }
        h1 { font-size: 20px; margin-bottom: 4px; }
        .fecha { color: #666; font-size: 12px; margin-bottom: 20px; }
        .resumen { display: flex; gap: 12px; margin-bottom: 24px; }
        .card { flex: 1; border: 1px solid #ddd; border-radius: 10px; padding: 12px; }
        .card .label { font-size: 11px; color: #666; text-transform: uppercase; }
        .card .valor { font-size: 18px; font-weight: 700; margin-top: 4px; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th { text-align: left; border-bottom: 2px solid #333; padding: 6px 4px; font-size: 11px; text-transform: uppercase; color: #444; }
        td { padding: 6px 4px; border-bottom: 1px solid #eee; }
      </style>
    </head>
    <body>
      <h1>Wallet — Historial de transacciones</h1>
      <div class="fecha">Generado el ${fecha}</div>
      <div class="resumen">
        <div class="card"><div class="label">Balance</div><div class="valor">${balance >= 0 ? '+' : '-'}${formatear(Math.abs(balance))}</div></div>
        <div class="card"><div class="label">Ingresos</div><div class="valor">+${formatear(totalIngresos)}</div></div>
        <div class="card"><div class="label">Gastos</div><div class="valor">-${formatear(totalGastos)}</div></div>
      </div>
      <table>
        <thead><tr><th>Fecha</th><th>Tipo</th><th>Descripción</th><th>Categoría</th><th style="text-align:right">Monto</th></tr></thead>
        <tbody>${filas}</tbody>
      </table>
    </body>
  </html>`;

  const { uri } = await Print.printToFileAsync({ html });
  const disponible = await Sharing.isAvailableAsync();
  if (disponible) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Exportar PDF' });
  } else {
    throw new Error('Compartir no está disponible en este dispositivo');
  }
}