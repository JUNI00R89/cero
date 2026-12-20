import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';

const ICONOS = {
  Inicio: 'home',
  Calendario: 'calendar',
  Metas: 'flag',
  Conversor: 'refresh-cw',
  Configuracion: 'settings',
};

const RELLENO = 6; // espacio interno de la píldora alrededor de las pestañas

/**
 * Barra de pestañas flotante: una píldora con sombra separada de los
 * bordes, con un resaltado que se desliza hasta la pestaña activa.
 * Se usa como `tabBar` del Tab.Navigator en App.js.
 */
export default function BarraNavegacion({ state, descriptors, navigation }) {
  const { theme, modo } = useTheme();
  const insets = useSafeAreaInsets();
  const [ancho, setAncho] = useState(0);
  const posicion = useRef(new Animated.Value(state.index)).current;

  useEffect(() => {
    Animated.spring(posicion, {
      toValue: state.index,
      useNativeDriver: true,
      damping: 18,
      stiffness: 180,
      mass: 0.8,
    }).start();
  }, [state.index, posicion]);

  const total = state.routes.length;
  const anchoPestana = ancho > 0 ? (ancho - RELLENO * 2) / total : 0;

  return (
    <View
      style={[
        styles.zona,
        { backgroundColor: theme.background, paddingBottom: Math.max(insets.bottom, 8) + 6 },
      ]}
    >
      <View
        onLayout={(e) => setAncho(e.nativeEvent.layout.width)}
        style={[
          styles.pildora,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            shadowColor: modo === 'dark' ? '#000' : '#444',
          },
        ]}
      >
        {anchoPestana > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.resaltado,
              {
                width: anchoPestana,
                backgroundColor: theme.accentFade,
                transform: [{
                  translateX: posicion.interpolate({
                    inputRange: [0, Math.max(total - 1, 1)],
                    outputRange: [0, anchoPestana * Math.max(total - 1, 1)],
                  }),
                }],
              },
            ]}
          />
        )}

        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const enfocada = state.index === index;
          const etiqueta = options.tabBarLabel ?? options.title ?? route.name;
          const color = enfocada ? theme.accent : theme.textSecondary;

          const alPresionar = () => {
            const evento = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!enfocada && !evento.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          const alMantener = () => {
            navigation.emit({ type: 'tabLongPress', target: route.key });
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={enfocada ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? String(etiqueta)}
              onPress={alPresionar}
              onLongPress={alMantener}
              android_ripple={null}
              style={styles.pestana}
            >
              <Feather name={ICONOS[route.name] ?? 'circle'} size={20} color={color} />
              <Text
                numberOfLines={1}
                style={[styles.etiqueta, { color, fontWeight: enfocada ? '700' : '500' }]}
              >
                {etiqueta}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  zona: {
    paddingHorizontal: 14,
    paddingTop: 6,
  },
  pildora: {
    flexDirection: 'row',
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    padding: RELLENO,
    elevation: 12,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
  },
  resaltado: {
    position: 'absolute',
    top: RELLENO,
    bottom: RELLENO,
    left: RELLENO,
    borderRadius: 20,
  },
  pestana: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 3,
  },
  etiqueta: {
    fontSize: 10,
  },
});
