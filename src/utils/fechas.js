// Única fuente de verdad para fecha/hora "de hoy" en zona horaria local.
//
// Antes esta lógica estaba copiada a mano en 6 archivos distintos
// (HomeScreen, AgregarTransaccionScreen, DeudasScreen, deudas.js,
// EntradaRapida, widgetData.js), y una de esas copias (la del widget)
// usaba una fórmula ligeramente distinta a las demás. Como el widget
// corre en un proceso separado de Android, cualquier diferencia entre
// copias puede desincronizar silenciosamente lo que muestra el widget
// de lo que muestra la app — que es justo lo que pasó.
//
// Regla: SIEMPRE importar de aquí, nunca reimplementar esto en otro archivo.

export function fechaLocalHoy() {
  const d = new Date();
  const year  = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day   = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Fecha (YYYY-MM-DD) en horario local de un Date cualquiera.
export function formatearFechaLocal(d) {
  const year  = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day   = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Fecha (YYYY-MM-DD) local de hace/dentro de `dias` días desde `base`
// (por defecto hoy). Ej: fechaLocalConOffset(-6) = hace 6 días.
export function fechaLocalConOffset(dias, base = new Date()) {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + dias);
  return formatearFechaLocal(d);
}

// Fecha (YYYY-MM-DD) del mismo día `dia` pero `mesesDespues` meses después
// de (anio, mes), con mes de 0 a 11. Si ese mes es más corto, usa su último
// día: un pago del 31 cae el 28/29 de febrero y el 30 de abril, en vez de
// saltar al mes siguiente como hace new Date(2026, 1, 31) → 3 de marzo.
export function fechaMismoDiaEnMeses(anio, mes, dia, mesesDespues) {
  const primero = new Date(anio, mes + mesesDespues, 1);
  const ultimoDia = new Date(primero.getFullYear(), primero.getMonth() + 1, 0).getDate();
  return formatearFechaLocal(
    new Date(primero.getFullYear(), primero.getMonth(), Math.min(dia, ultimoDia))
  );
}

export function horaLocalAhora() {
  const d = new Date();
  const horas   = String(d.getHours()).padStart(2, '0');
  const minutos = String(d.getMinutes()).padStart(2, '0');
  return `${horas}:${minutos}`;
}

// Nombre del día de la semana en español, ej. "martes".
export function diaSemanaLocal() {
  const dias = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
  return dias[new Date().getDay()];
}

// Fecha (YYYY-MM-DD) del lunes de la semana actual, en horario local.
// Se usa para calcular "gastos de esta semana" (ej. en el widget), siempre
// con lunes como primer día — mismo criterio que ResumenSemanal.js.
export function inicioSemanaLocal() {
  const hoy = new Date();
  const dia = hoy.getDay(); // 0 = domingo
  const diff = hoy.getDate() - dia + (dia === 0 ? -6 : 1);
  const lunes = new Date(hoy);
  lunes.setDate(diff);
  const year  = lunes.getFullYear();
  const month = String(lunes.getMonth() + 1).padStart(2, '0');
  const day   = String(lunes.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
