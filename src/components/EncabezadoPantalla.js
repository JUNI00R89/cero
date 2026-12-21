import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

// Encabezado común de las pantallas que se abren encima de las pestañas
// (Conversor, Préstamos, Movimientos…): botón redondo para volver, un
// subtítulo pequeño y el título, igual que en Inicio, Metas y Ajustes.
// `derecha` es un elemento opcional que va al final (por ejemplo un botón).
export default function EncabezadoPantalla({ titulo, subtitulo, onVolver, derecha }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
      {onVolver && (
        <TouchableOpacity
          onPress={onVolver}
          style={[styles.volver, { backgroundColor: theme.surface }]}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          accessibilityLabel="Volver"
        >
          <Feather name="arrow-left" size={18} color={theme.textPrimary} />
        </TouchableOpacity>
      )}
      <View style={{ flex: 1 }}>
        {!!subtitulo && (
          <Text style={[styles.sub, { color: theme.textMuted }]} numberOfLines={1}>{subtitulo}</Text>
        )}
        <Text style={[styles.titulo, { color: theme.textPrimary }]} numberOfLines={1}>{titulo}</Text>
      </View>
      {derecha}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 12 },
  volver: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  sub: { fontSize: 12, fontWeight: '500' },
  titulo: { fontSize: 20, fontWeight: '800', marginTop: 2 },
});
