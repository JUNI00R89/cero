import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { coloresFlujo } from '../constants/coloresCategoria';

function inicioSemana(fecha) {
  const d = new Date(fecha);
  const dia = d.getDay();
  const diff = d.getDate() - dia + (dia === 0 ? -6 : 1); // lunes como inicio
  return new Date(d.setDate(diff));
}

const LETRAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const NOMBRES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const ALTO_BARRAS = 72;

export default function ResumenSemanal({ transacciones }) {
  const { theme, modo, formatear } = useTheme();
  const flujo = coloresFlujo(modo);
  // Día elegido para ver su monto; null = hoy.
  const [seleccion, setSeleccion] = useState(null);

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
  // Gastar menos es bueno (verde); gastar más, alerta (rojo).
  const colorVariacion = bajo ? flujo.ingreso : subio ? flujo.gasto : theme.textSecondary;

  const dia = seleccion ?? resumen.indiceHoy;
  const maximo = Math.max(...resumen.porDia);
  const textoDia = dia === resumen.indiceHoy ? 'Hoy' : NOMBRES[dia];

  let pie;
  if (resumen.semanaRecienEmpieza) pie = 'Semana nueva: todavía no hay gastos';
  else if (resumen.gastoAnterior > 0 || resumen.gastoSemanaPasada > 0) {
    pie = `Semana pasada a esta altura: ${formatear(resumen.gastoAnterior)}`;
  } else pie = 'Sin datos de la semana pasada para comparar';

  return (
    <View style={[styles.container, { backgroundColor: theme.surface }]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.titulo, { color: theme.textMuted }]}>Esta semana</Text>
          <Text style={[styles.monto, { color: theme.textPrimary }]} numberOfLines={1} adjustsFontSizeToFit>
            {formatear(resumen.gastoActual)}
          </Text>
        </View>
        {resumen.variacionPct !== null && (
          <View style={[styles.pastilla, { backgroundColor: colorVariacion + '22' }]}>
            <Feather
              name={subio ? 'arrow-up-right' : bajo ? 'arrow-down-right' : 'minus'}
              size={13}
              color={colorVariacion}
            />
            <Text style={[styles.pastillaTexto, { color: colorVariacion }]}>
              {resumen.variacionPct === 0 ? 'Igual' : `${Math.abs(resumen.variacionPct)} %`}
            </Text>
          </View>
        )}
      </View>

      {/* Gasto de cada día, de lunes a domingo. Toca un día para ver cuánto fue. */}
      <View style={styles.barras}>
        {resumen.porDia.map((valor, i) => {
          const alto = maximo > 0 && valor > 0 ? Math.max((valor / maximo) * ALTO_BARRAS, 8) : 0;
          const esHoy = i === resumen.indiceHoy;
          const elegido = i === dia;
          const futuro = i > resumen.indiceHoy;
          return (
            <Pressable
              key={i}
              style={styles.columna}
              onPress={() => !futuro && setSeleccion(i)}
              disabled={futuro}
              accessibilityLabel={`${NOMBRES[i]}: ${formatear(valor)}`}
            >
              <View style={[styles.pista, { backgroundColor: theme.surfaceHover, opacity: futuro ? 0.5 : 1 }]}>
                {alto > 0 && (
                  <View style={[styles.barra, {
                    height: alto,
                    backgroundColor: elegido ? theme.accent : theme.textMuted,
                    opacity: elegido ? 1 : 0.55,
                  }]} />
                )}
              </View>
              <View style={[styles.letraWrap, esHoy && { backgroundColor: theme.surfaceHover }]}>
                <Text style={[styles.letra, {
                  color: elegido ? theme.textPrimary : theme.textMuted,
                  fontWeight: elegido ? '800' : '600',
                }]}>
                  {LETRAS[i]}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.pie, { borderTopColor: theme.border }]}>
        <Text style={[styles.pieDia, { color: theme.textSecondary }]}>
          {textoDia} · <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>{formatear(resumen.porDia[dia])}</Text>
        </Text>
        <Text style={[styles.pieTexto, { color: theme.textMuted }]} numberOfLines={2}>{pie}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 22, padding: 18, marginHorizontal: 16, marginTop: 12 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 16 },
  titulo: { fontSize: 12, fontWeight: '600' },
  monto: { fontSize: 26, fontWeight: '800', marginTop: 2, letterSpacing: -0.5 },
  pastilla: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingVertical: 5, paddingHorizontal: 9, borderRadius: 999 },
  pastillaTexto: { fontSize: 12, fontWeight: '700' },
  barras: { flexDirection: 'row', alignItems: 'flex-end', height: ALTO_BARRAS + 30 },
  columna: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  pista: { width: 14, height: ALTO_BARRAS, borderRadius: 7, justifyContent: 'flex-end', overflow: 'hidden' },
  barra: { width: '100%', borderRadius: 7 },
  letraWrap: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  letra: { fontSize: 11 },
  pie: { marginTop: 14, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, gap: 3 },
  pieDia: { fontSize: 13 },
  pieTexto: { fontSize: 12, lineHeight: 17 },
});
