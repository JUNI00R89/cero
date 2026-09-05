import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

// Umbrales para no generar ruido: categorías con montos muy pequeños o
// sin gasto el mes anterior no entran en la comparación (evita un falso
// "gastaste 500% más" cuando en realidad es $2.000 vs $12.000).
const MONTO_MINIMO_RELEVANTE = 20000;
const PORCENTAJE_MINIMO_ALERTA = 30;

function mesISO(offsetMeses = 0) {
  const d = new Date();
  d.setMonth(d.getMonth() + offsetMeses);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function totalesPorCategoria(transacciones, mes) {
  const totales = {};
  transacciones.forEach((t) => {
    if (t.tipo !== 'GASTO' || !t.fecha?.startsWith(mes)) return;
    const cat = t.categoria?.nombre || 'Sin categoría';
    totales[cat] = (totales[cat] || 0) + Number(t.monto);
  });
  return totales;
}

export default function DetectorAnomalias({ transacciones }) {
  const { theme } = useTheme();

  const anomalias = useMemo(() => {
    const actual = totalesPorCategoria(transacciones, mesISO(0));
    const anterior = totalesPorCategoria(transacciones, mesISO(-1));

    return Object.keys(actual)
      .map((categoria) => {
        const gastoActual = actual[categoria];
        const gastoAnterior = anterior[categoria] || 0;
        if (gastoActual < MONTO_MINIMO_RELEVANTE || gastoAnterior === 0) return null;

        const cambioPct = ((gastoActual - gastoAnterior) / gastoAnterior) * 100;
        if (cambioPct < PORCENTAJE_MINIMO_ALERTA) return null;

        return { categoria, gastoActual, gastoAnterior, cambioPct };
      })
      .filter(Boolean)
      .sort((a, b) => b.cambioPct - a.cambioPct);
  }, [transacciones]);

  if (anomalias.length === 0) return null;

  return (
    <View style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.header}>
        <Feather name="trending-up" size={16} color="#FF9500" />
        <Text style={[styles.titulo, { color: theme.textPrimary }]}>Cambios en tus gastos</Text>
      </View>

      {anomalias.map((a) => (
        <Text key={a.categoria} style={[styles.texto, { color: theme.textSecondary }]}>
          <Text style={{ fontWeight: '700', color: theme.textPrimary }}>{a.categoria}</Text>
          {' '}subió {Math.round(a.cambioPct)}% vs. el mes pasado (${a.gastoActual.toLocaleString('es-CO')} de ${a.gastoAnterior.toLocaleString('es-CO')})
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 14, borderWidth: 1, padding: 12, marginHorizontal: 16, marginTop: 10, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  titulo: { fontSize: 14, fontWeight: '700' },
  texto: { fontSize: 12, lineHeight: 17 },
});