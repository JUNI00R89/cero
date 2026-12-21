import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { calcularRachaSinGastoHormiga } from '../services/rachas';

export default function RachaAhorro() {
  const { theme } = useTheme();
  const [racha, setRacha] = useState(null);

  useFocusEffect(
    useCallback(() => {
      calcularRachaSinGastoHormiga()
        .then((r) => setRacha(r.racha))
        .catch((e) => console.log('No se pudo calcular la racha:', e.message));
    }, [])
  );

  if (!racha || racha < 1) return null;

  return (
    <View style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={[styles.icono, { backgroundColor: theme.surfaceHover }]}>
        <Feather name="zap" size={18} color="#f5a623" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.titulo, { color: theme.textPrimary }]}>
          🔥 {racha} {racha === 1 ? 'día' : 'días'} sin gasto hormiga
        </Text>
        <Text style={[styles.texto, { color: theme.textSecondary }]}>
          Ni una compra pequeña — sigue así
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: 20, borderWidth: 0, padding: 12,
    marginHorizontal: 16, marginTop: 12,
  },
  icono: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontSize: 13, fontWeight: '700', marginBottom: 2 },
  texto: { fontSize: 12, lineHeight: 16 },
});