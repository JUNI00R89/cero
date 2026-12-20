import React, { useEffect, useRef, useState } from 'react';
import { Text, Animated } from 'react-native';

/**
 * Muestra un número que "cuenta" suavemente hacia el valor nuevo cada vez
 * que cambia, en vez de saltar de golpe. El texto que lo envuelve (prefijo,
 * signo, símbolo de moneda) se pasa como children antes/después si hace falta,
 * o se arma completo con la prop `formatear`.
 *
 * Uso:
 *   <AnimatedNumber value={total} formatear={(n) => `$${n.toLocaleString('es-CO')}`} style={...} />
 */
export default function AnimatedNumber({ value, formatear, duracion = 450, style, renderTexto }) {
  const anim = useRef(new Animated.Value(value || 0)).current;
  const [mostrado, setMostrado] = useState(value || 0);

  useEffect(() => {
    const listener = anim.addListener(({ value: v }) => {
      setMostrado(v);
    });

    Animated.timing(anim, {
      toValue: value || 0,
      duration: duracion,
      useNativeDriver: false, // animar un número mostrado en texto no puede usar el driver nativo
    }).start();

    return () => anim.removeListener(listener);
  }, [value]);

  const texto = formatear ? formatear(mostrado) : String(Math.round(mostrado));

  // renderTexto permite dibujar el texto a medida (p. ej. decimales más
  // pequeños) sin perder la animación.
  if (renderTexto) return renderTexto(texto);
  return <Text style={style}>{texto}</Text>;
}