// Identificadores únicos para lo que se guarda en el celular.
//
// Antes se usaba solo Date.now(): dos registros creados en el mismo
// milisegundo (por ejemplo, desde un ciclo o dos toques muy rápidos)
// quedaban con el mismo id. Ahora se le agrega una parte aleatoria.
// Se conserva el prefijo de siempre (tx-, fijo-...) para que los ids
// nuevos se vean igual que los viejos.
export function generarId(prefijo = '') {
  const aleatorio = Math.random().toString(36).slice(2, 8);
  return `${prefijo}${Date.now()}-${aleatorio}`;
}
