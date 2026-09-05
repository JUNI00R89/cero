import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  FlatList, Dimensions, Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import { STORAGE_KEYS } from '../constants/storageKeys';

const { width } = Dimensions.get('window');

const SLIDES = [
  {
    icono: 'circle',
    titulo: 'Bienvenido a Cero',
    texto: 'Controla tus gastos, ahorra con propósito y mantén tus cuentas claras — todo desde tu celular, sin depender de internet.',
  },
  {
    icono: 'plus-circle',
    titulo: 'Agrega en segundos',
    texto: 'Registra gastos e ingresos con foto del recibo, elige la cuenta (efectivo, tarjeta, ahorros) y crea tus propias categorías cuando las necesites.',
  },
  {
    icono: 'compass',
    titulo: '¿Cuánto puedo gastar hoy?',
    texto: 'En tu inicio verás un número claro: cuánto te queda disponible por día, ya descontando lo que debes pagar este mes y lo que quieres ahorrar. Si vas a hacer una compra grande, te avisamos antes de guardarla cómo afecta ese límite.',
  },
  {
    icono: 'layout',
    titulo: 'Sigue tu gasto sin abrir la app',
    texto: 'Activa el widget de pantalla de inicio o una notificación fija con el total gastado hoy — se actualizan solos, sin que tengas que entrar a revisar.',
  },
  {
    icono: 'bell',
    titulo: 'Detecta tus pagos automáticamente',
    texto: 'Si usas Bancolombia, Nequi o Daviplata, la app puede leer la notificación del pago y prellenarte el monto y el comercio — tú solo confirmas antes de guardar. Actívalo desde Configuración.',
  },
  {
    icono: 'pie-chart',
    titulo: 'Presupuestos, gasto hormiga y rachas',
    texto: 'Define un límite por categoría y recibe una alerta antes de pasarte. Detectamos esos gastitos pequeños que se acumulan sin que te des cuenta, te avisamos si una categoría sube mucho respecto al mes pasado, y llevamos la cuenta de tus rachas de buen manejo.',
  },
  {
    icono: 'target',
    titulo: 'Metas de ahorro',
    texto: 'Ponte un objetivo y una fecha. Te decimos cuánto deberías ahorrar por semana para llegar a tiempo, y verás tu progreso en tiempo real cada vez que agregues un ingreso.',
  },
  {
    icono: 'users',
    titulo: 'Quién te debe, a quién le debes',
    texto: 'Lleva el registro de préstamos entre amigos y familia, y envía un recordatorio de pago por WhatsApp con tus datos de cobro en un toque.',
  },
  {
    icono: 'shield',
    titulo: 'Nunca pierdas tus datos',
    texto: 'Como todo vive en tu celular, desde Configuración puedes generar una copia de seguridad de todo tu historial y guardarla donde quieras (Drive, correo, etc.) — por si cambias de celular o algo sale mal.',
  },
  {
    icono: 'wifi-off',
    titulo: 'Funciona sin internet, siempre',
    texto: 'Todos tus datos viven en tu celular. No necesitas conexión para usar la app, y puedes protegerla con un PIN desde Configuración.',
  },
];
// onTerminar: se usa la primera vez, cuando esta pantalla se muestra por
// fuera del Stack (App.js la renderiza directo, no hay navigation).
// navigation: se usa cuando el usuario vuelve a abrir el tutorial desde
// Ajustes → "Ver tutorial de nuevo" (ahí sí es una pantalla normal del
// Stack, y React Navigation le pasa navigation automáticamente).
export default function OnboardingScreen({ onTerminar, navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [indice, setIndice] = useState(0);
  const listaRef = useRef(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const finalizar = async () => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.TUTORIAL_VISTO, 'true');
    } catch (e) {
      console.log('Error guardando tutorial visto:', e.message);
    }
    if (onTerminar) {
      onTerminar();
    } else {
      navigation?.goBack();
    }
  };

  const siguiente = () => {
    if (indice < SLIDES.length - 1) {
      listaRef.current?.scrollToIndex({ index: indice + 1 });
    } else {
      finalizar();
    }
  };

  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
    { useNativeDriver: false }
  );

  const onMomentumEnd = (e) => {
    const nuevoIndice = Math.round(e.nativeEvent.contentOffset.x / width);
    setIndice(nuevoIndice);
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <TouchableOpacity
        style={[styles.saltar, { top: insets.top + 12 }]}
        onPress={finalizar}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Text style={{ color: theme.textMuted, fontSize: 13, fontWeight: '600' }}>Saltar</Text>
      </TouchableOpacity>

      <FlatList
        ref={listaRef}
        data={SLIDES}
        keyExtractor={(_, i) => String(i)}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        onMomentumScrollEnd={onMomentumEnd}
        scrollEventThrottle={16}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }]}>
            <View style={[styles.iconoBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Feather name={item.icono} size={44} color={theme.accent} />
            </View>
            <Text style={[styles.titulo, { color: theme.textPrimary }]}>{item.titulo}</Text>
            <Text style={[styles.texto, { color: theme.textSecondary }]}>{item.texto}</Text>
          </View>
        )}
      />

      <View style={styles.dots}>
        {SLIDES.map((_, i) => {
          const anchoAnimado = scrollX.interpolate({
            inputRange: [width * (i - 1), width * i, width * (i + 1)],
            outputRange: [8, 22, 8],
            extrapolate: 'clamp',
          });
          const opacidadAnimada = scrollX.interpolate({
            inputRange: [width * (i - 1), width * i, width * (i + 1)],
            outputRange: [0.3, 1, 0.3],
            extrapolate: 'clamp',
          });
          return (
            <Animated.View
              key={i}
              style={[
                styles.dot,
                { backgroundColor: theme.accent, width: anchoAnimado, opacity: opacidadAnimada },
              ]}
            />
          );
        })}
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 20 }]}>
        <TouchableOpacity
          style={[styles.btnSiguiente, { backgroundColor: theme.accent }]}
          onPress={siguiente}
          activeOpacity={0.85}
        >
          <Text style={[styles.btnTexto, { color: theme.background }]}>
            {indice === SLIDES.length - 1 ? 'Comenzar' : 'Siguiente'}
          </Text>
          <Feather name="arrow-right" size={18} color={theme.background} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  saltar: { position: 'absolute', right: 20, zIndex: 10, padding: 8 },
  slide: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 36 },
  iconoBox: {
    width: 96, height: 96, borderRadius: 28, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', marginBottom: 28,
  },
  titulo: { fontSize: 22, fontWeight: '800', textAlign: 'center', marginBottom: 12 },
  texto: { fontSize: 14, lineHeight: 21, textAlign: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 4 },
  dot: { height: 8, borderRadius: 4 },
  footer: { paddingHorizontal: 24, paddingTop: 16 },
  btnSiguiente: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 16, borderRadius: 16,
  },
  btnTexto: { fontWeight: '700', fontSize: 16 },
});