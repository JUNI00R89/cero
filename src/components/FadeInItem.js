import React, { useEffect, useRef } from 'react';
import { Animated } from 'react-native';

/**
 * Envuelve cualquier contenido para que aparezca con un fade + slide leve
 * hacia arriba al montarse. Usa el driver nativo, así que no afecta el
 * rendimiento del hilo de JS aunque se use en muchos ítems de una lista.
 *
 * Uso:
 *   <FadeInItem><TransaccionItem ... /></FadeInItem>
 */
export default function FadeInItem({ children, duracion = 260, retraso = 0, style }) {
  const opacidad = useRef(new Animated.Value(0)).current;
  const traslado = useRef(new Animated.Value(8)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacidad, {
        toValue: 1,
        duration: duracion,
        delay: retraso,
        useNativeDriver: true,
      }),
      Animated.timing(traslado, {
        toValue: 0,
        duration: duracion,
        delay: retraso,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <Animated.View style={[style, { opacity: opacidad, transform: [{ translateY: traslado }] }]}>
      {children}
    </Animated.View>
  );
}