import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

function inicioSemana(fecha) {
  const d = new Date(fecha);
  const dia = d.getDay();
  const diff = d.getDate() - dia + (dia === 0 ? -6 : 1); // lunes como inicio
  return new Date(d.setDate(diff));
}

export default function ResumenSemanal({ transacciones }) {
  const { theme } = useTheme();

  const resumen = useMemo(() => {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const inicioActual = inicioSemana(new Date(hoy));
    const inicioAnterior = new Date(inicioActual);
    inicioAnterior.setDate(inicioAnterior.getDate() - 7);
    const finAnterior = new Date(inicioActual);
    finAnterior.setDate(finAnterior.getDate() - 1);

    let gastoActual = 0;
    let gastoAnterior = 0;

    transacciones.forEach((t) => {
      if (t.tipo !== 'GASTO') return;
      const f = new Date(t.fecha + 'T00:00:00');
      if (f >= inicioActual) gastoActual += Number(t.monto);
      else if (f >= inicioAnterior && f <= finAnterior) gastoAnterior += Number(t.monto);
    });

    let variacionPct = null;
    if (gastoAnterior > 0) {
      variacionPct = Math.round(((gastoActual - gastoAnterior) / gastoAnterior) * 100);
    }

    return { gastoActual, gastoAnterior, variacionPct };
  }, [transacciones]);

  const bajo = resumen.variacionPct !== null && resumen.variacionPct < 0;
  const subio = resumen.variacionPct !== null && resumen.variacionPct > 0;

  return (
    <View style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.header}>
        <Feather name="trending-up" size={16} color={theme.textPrimary} />
        <Text style={[styles.titulo, { color: theme.textPrimary }]}>Esta semana</Text>
      </View>

      <Text style={[styles.monto, { color: theme.textPrimary }]}>
        ${resumen.gastoActual.toLocaleString('es-CO')}
      </Text>

      {resumen.variacionPct !== null ? (
        <View style={styles.variacionRow}>
          <Feather
            name={subio ? 'arrow-up-right' : bajo ? 'arrow-down-right' : 'minus'}
            size={13}
            color={theme.textSecondary}
          />
          <Text style={[styles.variacionTexto, { color: theme.textSecondary }]}>
            {Math.abs(resumen.variacionPct)}% {subio ? 'más' : bajo ? 'menos' : 'igual'} que la semana pasada
          </Text>
        </View>
      ) : (
        <Text style={[styles.variacionTexto, { color: theme.textMuted }]}>
          Sin datos de la semana pasada para comparar
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 16, borderWidth: 1, padding: 16, marginHorizontal: 16, marginTop: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  titulo: { fontSize: 14, fontWeight: '700' },
  monto: { fontSize: 26, fontWeight: '800', marginBottom: 4 },
  variacionRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  variacionTexto: { fontSize: 12 },
});