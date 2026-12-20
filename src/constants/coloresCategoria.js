// Colores suaves por categoría para los iconos de movimientos.
// Cada color se usa como tinte del fondo (con transparencia) y como color del
// icono, así se ve bien tanto en modo oscuro como en claro.
const COLORES = {
  Comida: '#EF9F27',
  Transporte: '#378ADD',
  Entretenimiento: '#D4537E',
  Salud: '#E24B4A',
  Hogar: '#1D9E75',
  Salario: '#639922',
  Otro: '#878787',
};

const ICONOS = {
  Comida: 'coffee',
  Transporte: 'truck',
  Entretenimiento: 'film',
  Salud: 'heart',
  Hogar: 'home',
  Salario: 'briefcase',
  Otro: 'tag',
};

// Para categorías creadas por el usuario: un color estable según el nombre.
const EXTRA = ['#7F77DD', '#D85A30', '#1D9E75', '#BA7517', '#378ADD', '#D4537E'];

function colorPorNombre(nombre = '') {
  let h = 0;
  for (let i = 0; i < nombre.length; i++) h = (h * 31 + nombre.charCodeAt(i)) >>> 0;
  return EXTRA[h % EXTRA.length];
}

export function estiloCategoria(categoria) {
  const nombre = categoria?.nombre || 'Otro';
  const color = COLORES[nombre] ?? colorPorNombre(nombre);
  return {
    nombre,
    icono: categoria?.icono || ICONOS[nombre] || 'tag',
    color,
    fondo: color + '26', // ~15% de opacidad
  };
}

// Verde para ingresos y rojo para gastos, en tonos que se leen en ambos modos.
export function coloresFlujo(modo) {
  return modo === 'dark'
    ? { ingreso: '#5DCAA5', gasto: '#F09595' }
    : { ingreso: '#0F6E56', gasto: '#A32D2D' };
}
