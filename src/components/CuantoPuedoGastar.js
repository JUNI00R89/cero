import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { calcularCuantoPuedoGastar } from '../services/presupuestoDiario';
import { formatearDinero } from '../utils/moneda';

// En la moneda elegida en Ajustes (ver utils/moneda.js). El componente se
// vuelve a dibujar al cambiarla porque usa useTheme().
const formatoMonto = (n) => formatearDinero(n);

export default function CuantoPuedoGastar({ transacciones }) {
  const { theme } = useTheme();
  const [datos, setDatos] = useState(null);

  const cargar = useCallback(() => {
    calcularCuantoPuedoGastar(transacciones).then(setDatos).catch((e) => {
      console.log('No se pudo calcular cuánto puedes gastar:', e.message);
    });
  }, [transacciones]);

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  if (!datos) return null;

  const negativo = datos.gastoDiarioSugerido < 0;

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.header}>
        <Feather name="compass" size={16} color={theme.textPrimary} />
        <Text style={[styles.titulo, { color: theme.textPrimary }]}>Puedes gastar hoy</Text>
      </View>

      <Text style={[styles.montoGrande, { color: negativo ? '#e05353' : theme.accent }]}>
        {formatoMonto(datos.gastoDiarioSugerido)}
        <Text style={[styles.porDia, { color: theme.textSecondary }]}> / día</Text>
      </Text>

      {negativo && (
        <Text style={[styles.aviso, { color: '#e05353' }]}>
          Lo apartado en metas, tus pagos pendientes y tu ahorro programado ya superan lo que tienes disponible.
        </Text>
      )}

      <View style={styles.detalle}>
        <View style={styles.fila}>
          <Text style={[styles.filaLabel, { color: theme.textSecondary }]}>Disponible ahora</Text>
          <Text style={[styles.filaValor, { color: theme.textPrimary }]}>{formatoMonto(datos.disponible)}</Text>
        </View>
        {datos.apartadoEnMetas > 0 && (
          <View style={styles.fila}>
            <Text style={[styles.filaLabel, { color: theme.textSecondary }]}>Ya apartado en metas</Text>
            <Text style={[styles.filaValor, { color: theme.textPrimary }]}>−{formatoMonto(datos.apartadoEnMetas)}</Text>
          </View>
        )}
        <View style={styles.fila}>
          <Text style={[styles.filaLabel, { color: theme.textSecondary }]}>Pagos pendientes este mes</Text>
          <Text style={[styles.filaValor, { color: theme.textPrimary }]}>−{formatoMonto(datos.pagosPendientes)}</Text>
        </View>
        {datos.ahorroProgramado > 0 && (
          <View style={styles.fila}>
            <Text style={[styles.filaLabel, { color: theme.textSecondary }]}>Ahorro programado</Text>
            <Text style={[styles.filaValor, { color: theme.textPrimary }]}>−{formatoMonto(datos.ahorroProgramado)}</Text>
          </View>
        )}
        <View style={styles.fila}>
          <Text style={[styles.filaLabel, { color: theme.textSecondary }]}>Días restantes del mes</Text>
          <Text style={[styles.filaValor, { color: theme.textPrimary }]}>{datos.diasRestantesMes}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16, borderWidth: 1, padding: 16,
    marginHorizontal: 16, marginTop: 12, gap: 10,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titulo: { fontSize: 13, fontWeight: '700' },
  montoGrande: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  porDia: { fontSize: 14, fontWeight: '600' },
  aviso: { fontSize: 12, lineHeight: 16 },
  detalle: { gap: 6, marginTop: 2 },
  fila: { flexDirection: 'row', justifyContent: 'space-between' },
  filaLabel: { fontSize: 12 },
  filaValor: { fontSize: 12, fontWeight: '700' },
});