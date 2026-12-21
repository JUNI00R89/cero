import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/storageKeys';
import { COLORES_ACENTO } from '../constants/coloresAcento';
import { obtenerTasas } from '../services/tasasCambio';
import { configurarMoneda, formatearDinero, aCOP as aCOPBase, montoParaEditar as montoParaEditarBase, simboloEntrada } from '../utils/moneda';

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

// Modo claro en grises cálidos en vez de blanco puro, para que no encandile.
const BASE_LIGHT = {
  background:    '#ECEBE7',
  surface:       '#F5F4F0',
  surfaceHover:  '#E4E2DC',
  card:          '#F2F1ED',
  border:        '#DCDAD3',
  borderLight:   '#CFCDC6',
  textPrimary:   '#1C1C1A',
  textSecondary: '#5C5A55',
  textMuted:     '#9A978F',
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
  // Tasas de cambio para mostrar los montos (guardados en COP) en la moneda
  // elegida. Solo se piden si la moneda no es COP.
  const [tasas, setTasas]             = useState(null);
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

  useEffect(() => {
    if (moneda === 'COP') return undefined;
    let activo = true;
    obtenerTasas().then((t) => { if (activo) setTasas(t); });
    return () => { activo = false; };
  }, [moneda]);

  // Los servicios sin React (notificaciones, consejos, PDF) formatean con
  // la misma moneda y tasas.
  configurarMoneda(moneda, tasas);

  // Al cambiar de moneda (y ya con sus tasas) se redibujan los widgets para
  // que no se queden con la anterior. Se carga con require para no crear un
  // ciclo de imports (los widgets importan servicios que usan este módulo).
  const listoParaWidgets = moneda === 'COP' || !!tasas;
  const primeraVez = useRef(true);
  useEffect(() => {
    if (!listoParaWidgets) return;
    if (primeraVez.current) { primeraVez.current = false; return; } // App.js ya los refresca al abrir
    require('../widgets/renderizarWidgets').refrescarWidgets();
  }, [moneda, listoParaWidgets]);

  const formatear = useCallback(
    (montoCOP, opciones) => formatearDinero(montoCOP, { moneda, tasas, ...opciones }),
    [moneda, tasas]
  );

  // Campos de dinero: se escribe en la moneda elegida y se guarda en COP.
  const aCOP = useCallback(
    (texto, opciones) => aCOPBase(texto, { moneda, tasas, ...opciones }),
    [moneda, tasas]
  );
  const montoParaEditar = useCallback(
    (montoCOP) => montoParaEditarBase(montoCOP, { moneda, tasas }),
    [moneda, tasas]
  );
  const simboloMoneda = simboloEntrada({ moneda, tasas });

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
    <ThemeContext.Provider value={{ theme, modo, toggleModo, colorKey, setColorKey, moneda, setMoneda, tasas, formatear, aCOP, montoParaEditar, simboloMoneda, nombreUsuario, setNombreUsuario }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

// Formato de dinero en la moneda elegida (ver utils/moneda.js):
//   const { formatear } = useMoneda();
//   formatear(12500)                → "$12.500" en COP, "US$3,05" en USD
//   formatear(-500, { signo: true }) → "−$500"
export function useMoneda() {
  const { moneda, tasas, formatear, aCOP, montoParaEditar, simboloMoneda } = useContext(ThemeContext);
  return { moneda, tasas, formatear, aCOP, montoParaEditar, simboloMoneda };
}