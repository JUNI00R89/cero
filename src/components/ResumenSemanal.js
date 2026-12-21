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
    // Se compara con los mismos días de la semana pasada (lunes a hoy), no
    // con la semana pasada completa: un lunes contra 7 días daba "100% menos".
    const indiceHoy = (hoy.getDay() + 6) % 7;
    const finAnterior = new Date(inicioAnterior);
    finAnterior.setDate(finAnterior.getDate() + indiceHoy);

    let gastoActual = 0;
    let gastoAnterior = 0;
    let gastoSemanaPasada = 0; // semana pasada completa, solo para el mensaje
    const finSemanaPasada = new Date(inicioActual);
    finSemanaPasada.setDate(finSemanaPasada.getDate() - 1);
    const porDia = [0, 0, 0, 0, 0, 0, 0]; // lunes a domingo de esta semana

    transacciones.forEach((t) => {
      if (t.tipo !== 'GASTO') return;
      const f = new Date(t.fecha + 'T00:00:00');
      if (f >= inicioActual) {
        gastoActual += Number(t.monto);
        const indice = Math.round((f - inicioActual) / 86400000);
        if (indice >= 0 && indice < 7) porDia[indice] += Number(t.monto);
      }
      else if (f >= inicioAnterior && f <= finSemanaPasada) {
        gastoSemanaPasada += Number(t.monto);
        if (f <= finAnterior) gastoAnterior += Number(t.monto);
      }
    });

    let variacionPct = null;
    // El primer día de la semana sin gastos no se compara todavía.
    const semanaRecienEmpieza = indiceHoy === 0 && gastoActual === 0;
    if (gastoAnterior > 0 && !semanaRecienEmpieza) {
      variacionPct = Math.round(((gastoActual - gastoAnterior) / gastoAnterior) * 100);
    }
    return { gastoActual, gastoAnterior, gastoSemanaPasada, variacionPct, porDia, indiceHoy, semanaRecienEmpieza };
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
            {resumen.variacionPct === 0
              ? 'Igual que la semana pasada a esta altura'
              : `${Math.abs(resumen.variacionPct)}% ${subio ? 'más' : 'menos'} que la semana pasada a esta altura`}
          </Text>
        </View>
      ) : (
        <Text style={[styles.variacionTexto, { color: theme.textMuted }]}>
          {resumen.semanaRecienEmpieza
            ? 'Semana nueva: todavía no hay gastos'
            : resumen.gastoSemanaPasada > 0
              ? `La semana pasada a esta altura ibas en ${formatear(0)}`
              : 'Sin datos de la semana pasada para comparar'}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 22, borderWidth: 0, padding: 16, marginHorizontal: 16, marginTop: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  titulo: { fontSize: 14, fontWeight: '700', flex: 1 },
  monto: { fontSize: 15, fontWeight: '800' },
  barras: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: ALTO_BARRAS + 20, marginBottom: 10 },
  columna: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 5 },
  barra: { width: '100%', borderRadius: 5 },
  letra: { fontSize: 10, fontWeight: '600' },
  variacionRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  variacionTexto: { fontSize: 12, lineHeight: 17 },
});