import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

const CUENTAS = [
  { key: 'Efectivo',      icono: 'dollar-sign' },
  { key: 'Tarjeta',       icono: 'credit-card' },
  { key: 'Ahorros',       icono: 'briefcase' },
  { key: 'Transferencia', icono: 'repeat' },
  { key: 'Cuenta',        icono: 'home' },
];

export default function CuentasResumen({ transacciones }) {
  const { theme } = useTheme();

  const saldos = useMemo(() => {
    return CUENTAS.map((c) => {
      const propias = transacciones.filter((t) => (t.metodoPago || t.fuente) === c.key);
      const saldo = propias.reduce((acc, t) => {
        return t.tipo === 'GASTO' ? acc - Number(t.monto) : acc + Number(t.monto);
      }, 0);
      return { ...c, saldo };
    });
  }, [transacciones]);

  const hayDatos = saldos.some((s) => s.saldo !== 0);
  if (!hayDatos) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      {saldos.map((c) => (
        <View key={c.key} style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={[styles.icono, { backgroundColor: theme.surfaceHover }]}>
            <Feather name={c.icono} size={13} color={theme.textPrimary} />
          </View>
          <View>
            <Text style={[styles.label, { color: theme.textSecondary }]} numberOfLines={1}>{c.key}</Text>
            <Text style={[styles.saldo, { color: theme.textPrimary }]} numberOfLines={1}>
              {c.saldo < 0 ? '−' : ''}${Math.abs(c.saldo).toLocaleString('es-CO')}
            </Text>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { marginTop: 12 },
  container: { paddingHorizontal: 16, gap: 8 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: 12, borderWidth: 1,
    paddingVertical: 8, paddingHorizontal: 10,
  },
  icono: { width: 22, height: 22, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 9, fontWeight: '600' },
  saldo: { fontSize: 12, fontWeight: '800', marginTop: 1 },
});