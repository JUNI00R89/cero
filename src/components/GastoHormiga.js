import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { UMBRAL_GASTO_HORMIGA } from '../constants/gastoHormiga';

function mesActualISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function GastoHormiga({ transacciones }) {
  const { theme } = useTheme();

  const resumen = useMemo(() => {
    const mes = mesActualISO();
    const pequenos = transacciones.filter(
      (t) => t.tipo === 'GASTO' && Number(t.monto) < UMBRAL_GASTO_HORMIGA && t.fecha?.startsWith(mes)
    );
    const total = pequenos.reduce((acc, t) => acc + Number(t.monto), 0);
    // Proyección simple: si este ritmo se mantiene todos los meses del
    // año, esto es lo que representaría en 12 meses. No es una predicción
    // financiera exacta — es una forma de hacer visible algo que
    // normalmente se ignora por ser "solo $5.000 aquí y allá".
    const proyeccionAnual = total * 12;
    return { total, cantidad: pequenos.length, proyeccionAnual };
  }, [transacciones]);

  if (resumen.cantidad === 0) return null;

  return (
    <View style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={[styles.icono, { backgroundColor: theme.surfaceHover }]}>
        <Feather name="zap" size={18} color={theme.textPrimary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.titulo, { color: theme.textPrimary }]}>Gasto hormiga</Text>
        <Text style={[styles.texto, { color: theme.textSecondary }]}>
          Gastaste ${resumen.total.toLocaleString('es-CO')} en {resumen.cantidad} compras pequeñas este mes
        </Text>
        {resumen.proyeccionAnual > 0 && (
          <Text style={[styles.proyeccion, { color: theme.textMuted }]}>
            A este ritmo, representarían ~${resumen.proyeccionAnual.toLocaleString('es-CO')} al año
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: 14, borderWidth: 1, padding: 12,
    marginHorizontal: 16, marginTop: 12,
  },
  icono: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontSize: 13, fontWeight: '700', marginBottom: 2 },
  texto: { fontSize: 12, lineHeight: 16 },
  proyeccion: { fontSize: 11, lineHeight: 15, marginTop: 3, fontStyle: 'italic' },
});