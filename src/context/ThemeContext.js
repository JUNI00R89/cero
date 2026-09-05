import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { COLORES_ACENTO } from '../constants/coloresAcento';

export { COLORES_ACENTO };

const BASE_DARK = {
  background:    '#000000',
  surface:       '#141414',
  surfaceHover:  '#1e1e1e',
  card:          '#181818',
  border:        '#2a2a2a',
  borderLight:   '#3a3a3a',
  textPrimary:   '#ffffff',
  textSecondary: '#a0a0a0',
  textMuted:     '#5a5a5a',
};

const BASE_LIGHT = {
  background:    '#ffffff',
  surface:       '#f2f2f2',
  surfaceHover:  '#e8e8e8',
  card:          '#f7f7f7',
  border:        '#dcdcdc',
  borderLight:   '#cacaca',
  textPrimary:   '#000000',
  textSecondary: '#5a5a5a',
  textMuted:     '#9a9a9a',
};

const KEY_MODO   = STORAGE_KEYS.THEME_MODO;
const KEY_COLOR  = STORAGE_KEYS.THEME_COLOR;
const KEY_MONEDA = STORAGE_KEYS.THEME_MONEDA;
const KEY_NOMBRE = STORAGE_KEYS.USUARIO_NOMBRE;

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [modo, setModo]               = useState('dark');
  const [colorKey, setColorKeyState]  = useState('blanco');
  const [moneda, setMonedaState]      = useState('COP');
  const [nombreUsuario, setNombreUsuarioState] = useState('');
  const [cargado, setCargado]         = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [modoGuardado, colorGuardado, monedaGuardada, nombreGuardado] = await Promise.all([
          AsyncStorage.getItem(KEY_MODO),
          AsyncStorage.getItem(KEY_COLOR),
          AsyncStorage.getItem(KEY_MONEDA),
          AsyncStorage.getItem(KEY_NOMBRE),
        ]);
        if (modoGuardado === 'dark' || modoGuardado === 'light') {
          setModo(modoGuardado);
        }
        if (colorGuardado && COLORES_ACENTO.some(c => c.key === colorGuardado)) {
          setColorKeyState(colorGuardado);
        }
        if (monedaGuardada) {
          setMonedaState(monedaGuardada);
        }
        if (nombreGuardado) {
          setNombreUsuarioState(nombreGuardado);
        }
      } catch (e) {
        console.log('Error cargando preferencias de tema:', e.message);
      } finally {
        setCargado(true);
      }
    })();
  }, []);

  const toggleModo = () => {
    setModo((m) => {
      const nuevo = m === 'dark' ? 'light' : 'dark';
      AsyncStorage.setItem(KEY_MODO, nuevo).catch((e) =>
        console.log('Error guardando modo:', e.message)
      );
      return nuevo;
    });
  };

  const setColorKey = (key) => {
    setColorKeyState(key);
    AsyncStorage.setItem(KEY_COLOR, key).catch((e) =>
      console.log('Error guardando color:', e.message)
    );
  };

  const setMoneda = (key) => {
    setMonedaState(key);
    AsyncStorage.setItem(KEY_MONEDA, key).catch((e) =>
      console.log('Error guardando moneda:', e.message)
    );
  };

  const setNombreUsuario = (nombre) => {
    setNombreUsuarioState(nombre);
    AsyncStorage.setItem(KEY_NOMBRE, nombre).catch((e) =>
      console.log('Error guardando nombre:', e.message)
    );
  };

  const colorSeleccionado = COLORES_ACENTO.find(c => c.key === colorKey) || COLORES_ACENTO[0];
  const accentColor = modo === 'dark' ? colorSeleccionado.dark : colorSeleccionado.light;
  const base = modo === 'dark' ? BASE_DARK : BASE_LIGHT;

  const theme = {
    ...base,
    accent:      accentColor,
    accentFade:  accentColor + '25',
    accentLight: accentColor + '40',
    gasto:       base.textPrimary,
    ingreso:     base.textPrimary,
  };

  if (!cargado) return null;

  return (
    <ThemeContext.Provider value={{ theme, modo, toggleModo, colorKey, setColorKey, moneda, setMoneda, nombreUsuario, setNombreUsuario }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}