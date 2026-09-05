// Cálculo compartido de "cuánto falta ahorrar" para la meta activa, con
// el aporte recomendado por semana y por mes. Vive en su propio archivo
// para que tanto MetaAhorro.js (la tarjeta en la pantalla de Metas) como
// presupuestoDiario.js (el cálculo de "cuánto puedo gastar hoy") usen
// exactamente la misma matemática y nunca muestren números distintos
// para lo mismo.
export function calcularAporteRecomendado(meta) {
  const ahorrado = (meta.aportes || []).reduce((acc, a) => acc + Number(a.monto), 0);
  const objetivo = Number(meta.montoObjetivo) || 0;
  const restante = Math.max(objetivo - ahorrado, 0);
  const pct = objetivo > 0 ? Math.min((ahorrado / objetivo) * 100, 100) : 0;

  const hoy = new Date();
  const limite = new Date(meta.fechaLimite + 'T00:00:00');
  const diasRestantes = Math.max(Math.ceil((limite - hoy) / 86400000), 0);
  const semanasRestantes = Math.max(Math.ceil(diasRestantes / 7), 1);
  const mesesRestantes = Math.max(Math.ceil(diasRestantes / 30), 1);

  return {
    ahorrado,
    restante,
    pct,
    diasRestantes,
    semanasRestantes,
    mesesRestantes,
    aporteSemanal: restante / semanasRestantes,
    aporteMensual: restante / mesesRestantes,
  };
}