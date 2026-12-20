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

const LETRAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const ALTO_BARRAS = 56;

export default function ResumenSemanal({ transacciones }) {
  const { theme, formatear } = useTheme();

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
    const porDia = [0, 0, 0, 0, 0, 0, 0]; // lunes a domingo de esta semana

    transacciones.forEach((t) => {
      if (t.tipo !== 'GASTO') return;
      const f = new Date(t.fecha + 'T00:00:00');
      if (f >= inicioActual) {
        gastoActual += Number(t.monto);
        const indice = Math.round((f - inicioActual) / 86400000);
        if (indice >= 0 && indice < 7) porDia[indice] += Number(t.monto);
      }
      else if (f >= inicioAnterior && f <= finAnterior) gastoAnterior += Number(t.monto);
    });

    let variacionPct = null;
    if (gastoAnterior > 0) {
      variacionPct = Math.round(((gastoActual - gastoAnterior) / gastoAnterior) * 100);
    }

    const indiceHoy = (hoy.getDay() + 6) % 7;
    return { gastoActual, gastoAnterior, variacionPct, porDia, indiceHoy };
  }, [transacciones]);

  const bajo = resumen.variacionPct !== null && resumen.variacionPct < 0;
  const subio = resumen.variacionPct !== null && resumen.variacionPct > 0;

  return (
    <View style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.header}>
        <Feather name="trending-up" size={16} color={theme.textPrimary} />
        <Text style={[styles.titulo, { color: theme.textPrimary }]}>Esta semana</Text>
        <Text style={[styles.monto, { color: theme.textPrimary }]}>
          {formatear(resumen.gastoActual)}
        </Text>
      </View>

      {/* Gasto de cada día, de lunes a domingo, con hoy resaltado */}
      <View style={styles.barras}>
        {resumen.porDia.map((valor, i) => {
          const maximo = Math.max(...resumen.porDia);
          const alto = maximo > 0 ? Math.max((valor / maximo) * ALTO_BARRAS, valor > 0 ? 6 : 3) : 3;
          const esHoy = i === resumen.indiceHoy;
          const futuro = i > resumen.indiceHoy;
          return (
            <View key={i} style={styles.columna}>
              <View style={[styles.barra, {
                height: alto,
                backgroundColor: esHoy ? theme.accent : theme.borderLight,
                opacity: futuro ? 0.4 : 1,
              }]} />
              <Text style={[styles.letra, { color: esHoy ? theme.textPrimary : theme.textMuted }]}>
                {LETRAS[i]}
              </Text>
            </View>
          );
        })}
      </View>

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
  container: { borderRadius: 22, borderWidth: 1, padding: 16, marginHorizontal: 16, marginTop: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  titulo: { fontSize: 14, fontWeight: '700', flex: 1 },
  monto: { fontSize: 15, fontWeight: '800' },
  barras: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: ALTO_BARRAS + 20, marginBottom: 10 },
  columna: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 5 },
  barra: { width: '100%', borderRadius: 5 },
  letra: { fontSize: 10, fontWeight: '600' },
  variacionRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  variacionTexto: { fontSize: 12 },
});