import { listar } from './offlineTransacciones';
import { fechaLocalHoy } from '../utils/fechas';
import { UMBRAL_GASTO_HORMIGA } from '../constants/gastoHormiga';

const USUARIO_ID = 1;

// Cuenta cuántos días consecutivos, terminando AYER (el día de hoy no
// cuenta todavía — el usuario aún podría registrar algo pequeño más
// tarde), el usuario no tuvo ninguna compra "hormiga". Se detiene en el
// primer día hacia atrás que sí tuvo una, o cuando se llega al primer
// día del que hay registros (no tiene sentido "premiar" días de racha
// anteriores a que el usuario empezara a usar la app).
export async function calcularRachaSinGastoHormiga() {
  const res = await listar(USUARIO_ID);
  if (res.data.length === 0) return { racha: 0, primerDiaConDatos: null };

  const diasConGastoHormiga = new Set();
  let primerDiaConDatos = fechaLocalHoy();

  res.data.forEach((t) => {
    if (t.fecha < primerDiaConDatos) primerDiaConDatos = t.fecha;
    if (t.tipo === 'GASTO' && Number(t.monto) < UMBRAL_GASTO_HORMIGA) {
      diasConGastoHormiga.add(t.fecha);
    }
  });

  let racha = 0;
  const cursor = new Date();
  cursor.setDate(cursor.getDate() - 1); // empieza ayer

  while (true) {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, '0');
    const d = String(cursor.getDate()).padStart(2, '0');
    const fechaStr = `${y}-${m}-${d}`;

    if (fechaStr < primerDiaConDatos) break;
    if (diasConGastoHormiga.has(fechaStr)) break;

    racha += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { racha, primerDiaConDatos };
}