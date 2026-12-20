import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { fechaLocalHoy, horaLocalAhora } from '../utils/fechas';
import { generarId } from '../utils/ids';

const KEY = STORAGE_KEYS.DEUDAS;

export async function obtenerDeudas() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const lista = raw ? JSON.parse(raw) : [];
    // Compatibilidad: registros viejos sin campo `pagos` o `hora`.
    return lista.map((d) => ({
      ...d,
      pagos: d.pagos || [],
      hora: d.hora || null,
    }));
  } catch (e) {
    console.log('Error leyendo deudas:', e.message);
    return [];
  }
}

export async function guardarDeuda(deuda) {
  const lista = await obtenerDeudas();
  const nueva = {
    id: generarId(),
    persona: deuda.persona,
    tipo: deuda.tipo, // 'ME_DEBEN' | 'YO_DEBO'
    monto: deuda.monto,
    descripcion: deuda.descripcion || '',
    fecha: deuda.fecha || fechaLocalHoy(),
    hora: deuda.hora || horaLocalAhora(),
    pagos: [],           // [{ id, monto, fecha, hora }]
    pagado: false,       // true si se saldó por completo (manual o por pagos)
    creadoEn: Date.now(),
  };
  const actualizada = [nueva, ...lista];
  await AsyncStorage.setItem(KEY, JSON.stringify(actualizada));
  return nueva;
}

// Calcula cuánto queda pendiente de una deuda, restando todos los abonos.
export function montoRestante(deuda) {
  const abonado = (deuda.pagos || []).reduce((acc, p) => acc + Number(p.monto), 0);
  const resto = Number(deuda.monto) - abonado;
  return resto < 0 ? 0 : resto;
}

// Registra un abono parcial (o total) con fecha y hora exactas.
export async function registrarPago(deudaId, montoPago) {
  const lista = await obtenerDeudas();
  const actualizada = lista.map((d) => {
    if (d.id !== deudaId) return d;

    const nuevoPago = {
      id: generarId(),
      monto: montoPago,
      fecha: fechaLocalHoy(),
      hora: horaLocalAhora(),
    };
    const pagos = [...(d.pagos || []), nuevoPago];
    const restante = montoRestante({ ...d, pagos });

    return {
      ...d,
      pagos,
      pagado: restante <= 0,
    };
  });
  await AsyncStorage.setItem(KEY, JSON.stringify(actualizada));
  return actualizada;
}

// Deshace el último abono registrado (por si el usuario se equivocó).
export async function eliminarUltimoPago(deudaId) {
  const lista = await obtenerDeudas();
  const actualizada = lista.map((d) => {
    if (d.id !== deudaId || !d.pagos || d.pagos.length === 0) return d;
    const pagos = d.pagos.slice(0, -1);
    const restante = montoRestante({ ...d, pagos });
    return { ...d, pagos, pagado: restante <= 0 };
  });
  await AsyncStorage.setItem(KEY, JSON.stringify(actualizada));
  return actualizada;
}

// Marca la deuda como saldada por completo de una vez (ej: se la perdonaron).
export async function marcarPagada(id) {
  const lista = await obtenerDeudas();
  const actualizada = lista.map((d) =>
    d.id === id ? { ...d, pagado: !d.pagado } : d
  );
  await AsyncStorage.setItem(KEY, JSON.stringify(actualizada));
  return actualizada;
}

export async function eliminarDeuda(id) {
  const lista = await obtenerDeudas();
  const actualizada = lista.filter((d) => d.id !== id);
  await AsyncStorage.setItem(KEY, JSON.stringify(actualizada));
  return actualizada;
}