import React, { useRef } from 'react';
import { Animated, Pressable } from 'react-native';

/**
 * Envuelve cualquier tarjeta/botón para que se achique levemente al
 * presionarlo y vuelva a su tamaño con un rebote suave al soltar.
 * Usa el driver nativo (no afecta el rendimiento del hilo de JS).
 *
 * Uso:
 *   <PressableScale onPress={...} style={misEstilos}>
 *     ...contenido...
 *   </PressableScale>
 */
export default function PressableScale({ onPress, style, children, escalaMin = 0.96, ...resto }) {
  const escala = useRef(new Animated.Value(1)).current;

  const presionar = () => {
    Animated.timing(escala, { toValue: escalaMin, duration: 80, useNativeDriver: true }).start();
  };

  const soltar = () => {
    Animated.spring(escala, { toValue: 1, useNativeDriver: true, friction: 5 }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale: escala }] }}>
      <Pressable
        onPress={onPress}
        onPressIn={presionar}
        onPressOut={soltar}
        style={style}
        {...resto}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}