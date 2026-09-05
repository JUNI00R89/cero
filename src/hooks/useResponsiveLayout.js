import { useState, useEffect } from 'react';
import { Dimensions } from 'react-native';

export function useResponsiveLayout() {
  const [dimensiones, setDimensiones] = useState(Dimensions.get('window'));

  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      setDimensiones(window);
    });
    return () => subscription?.remove();
  }, []);

  const esTablet = dimensiones.width >= 768;
  const esLandscape = dimensiones.width > dimensiones.height;
  const esPantallaChica = dimensiones.width < 360;

  return { ...dimensiones, esTablet, esLandscape, esPantallaChica };
}