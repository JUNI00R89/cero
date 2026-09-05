// Única fuente de verdad para la paleta de colores de acento de la app.
//
// Antes vivía solo dentro de ThemeContext.js. Se separó a este archivo
// para que el widget de Android (que corre en un contexto separado y NO
// debe importar ThemeContext.js, un archivo de React con Context/hooks)
// pueda usar el mismo color que el usuario eligió en Ajustes sin arrastrar
// nada de React con él.
export const COLORES_ACENTO = [
  { key: 'blanco',    dark: '#ffffff', light: '#000000', label: 'Default' },
  { key: 'azul',      dark: '#4A9EFF', light: '#1a6fd4', label: 'Azul' },
  { key: 'verde',     dark: '#34C759', light: '#1e8c3a', label: 'Verde' },
  { key: 'morado',    dark: '#BF5AF2', light: '#8a2be2', label: 'Morado' },
  { key: 'naranja',   dark: '#FF9F0A', light: '#e07000', label: 'Naranja' },
  { key: 'rosa',      dark: '#FF375F', light: '#FF375F', label: 'Rosa' },
  { key: 'cyan',      dark: '#5AC8FA', light: '#0088cc', label: 'Cyan' },
  { key: 'rojo',      dark: '#ff0d00', light: '#ff0d00', label: 'Rojo' },
  { key: 'amarillo',  dark: '#FFD60A', light: '#a86b00', label: 'Amarillo' },
  { key: 'turquesa',  dark: '#30D5C8', light: '#0f766e', label: 'Turquesa' },
];