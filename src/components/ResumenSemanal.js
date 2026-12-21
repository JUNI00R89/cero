import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, Easing } from 'react-native';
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

// Barra de un día: al elegirla cambia de tono suavemente y su monto aparece
// con un fundido; al cambiar los datos crece o baja hasta su nueva altura.
function BarraDia({ alto, elegido, vacio, valor, theme, formatear }) {
  const tono = useRef(new Animated.Value(elegido ? 1 : 0)).current;
  const altura = useRef(new Animated.Value(4)).current;

  useEffect(() => {
    Animated.timing(tono, {
      toValue: elegido ? 1 : 0,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [elegido, tono]);

  useEffect(() => {
    Animated.timing(altura, {
      toValue: alto,
      duration: 450,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [alto, altura]);

  const colorBase = vacio ? theme.surfaceHover : theme.textMuted;
  const backgroundColor = vacio
    ? theme.surfaceHover
    : tono.interpolate({ inputRange: [0, 1], outputRange: [colorBase, theme.accent] });
  const opacity = vacio ? 1 : tono.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] });

  return (
    <>
      {valor > 0 && (
        <Animated.Text
          numberOfLines={1}
          style={[styles.valor, {
            color: theme.textPrimary,
            opacity: tono,
            transform: [{ translateY: tono.interpolate({ inputRange: [0, 1], outputRange: [4, 0] }) }],
          }]}
        >
          {formatear(valor)}
        </Animated.Text>
      )}
      <Animated.View style={[styles.barra, {
        height: altura,
        borderRadius: vacio ? 2 : 6,
        backgroundColor,
        opacity,
      }]} />
    </>
  );
}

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
  // Promedio de los días que ya pasaron (de lunes a hoy).
  const diasTranscurridos = resumen.indiceHoy + 1;
  const promedio = resumen.gastoActual / diasTranscurridos;
  const mostrarPromedio = diasTranscurridos > 1 && promedio > 0 && maximo > 0;
  const altoPromedio = mostrarPromedio ? (promedio / maximo) * ALTO_BARRAS : 0;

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

      {/* Gasto de cada día, de lunes a domingo, con la línea del promedio diario.
          Toca una barra para ver cuánto fue ese día. */}
      <View style={styles.barras}>
        {mostrarPromedio && (
          <>
            <View pointerEvents="none" style={[styles.lineaPromedio, { bottom: altoPromedio }]}>
              {Array.from({ length: 36 }).map((_, k) => (
                <View key={k} style={[styles.guion, { backgroundColor: theme.textMuted }]} />
              ))}
            </View>
            <Text
              pointerEvents="none"
              style={[styles.promedioTexto, { bottom: altoPromedio + 4, color: theme.textMuted }]}
            >
              prom. {formatear(Math.round(promedio))}
            </Text>
          </>
        )}
        {resumen.porDia.map((valor, i) => {
          const futuro = i > resumen.indiceHoy;
          const elegido = i === dia;
          const alto = maximo > 0 && valor > 0 ? Math.max((valor / maximo) * ALTO_BARRAS, 8) : 4;
          const vacio = futuro || valor === 0;
          return (
            <Pressable
              key={i}
              style={styles.columna}
              onPress={() => !futuro && setSeleccion(i)}
              disabled={futuro}
              accessibilityLabel={`${NOMBRES[i]}: ${formatear(valor)}`}
            >
              <BarraDia
                alto={alto}
                elegido={elegido && !vacio}
                vacio={vacio}
                valor={valor}
                theme={theme}
                formatear={formatear}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={styles.letras}>
        {LETRAS.map((letra, i) => (
          <Text
            key={i}
            style={[styles.letra, {
              color: i === dia ? theme.textPrimary : theme.textMuted,
              fontWeight: i === dia ? '800' : '600',
            }]}
          >
            {letra}
          </Text>
        ))}
      </View>

      <View style={[styles.pie, { borderTopColor: theme.border }]}>
        <Text style={[styles.pieTexto, { color: theme.textMuted }]} numberOfLines={2}>{pie}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 22, padding: 18, marginHorizontal: 16, marginTop: 12 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 14 },
  titulo: { fontSize: 12, fontWeight: '600' },
  monto: { fontSize: 26, fontWeight: '800', marginTop: 2, letterSpacing: -0.5 },
  pastilla: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingVertical: 5, paddingHorizontal: 9, borderRadius: 999 },
  pastillaTexto: { fontSize: 12, fontWeight: '700' },
  barras: { flexDirection: 'row', alignItems: 'stretch', height: ALTO_BARRAS + 20, gap: 8 },
  columna: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  barra: { width: '78%', maxWidth: 26 },
  valor: { fontSize: 10, fontWeight: '700', marginBottom: 4, width: 90, textAlign: 'center' },
  lineaPromedio: { position: 'absolute', left: 0, right: 0, height: 1, flexDirection: 'row', justifyContent: 'space-between', opacity: 0.6 },
  guion: { width: 4, height: 1 },
  promedioTexto: { position: 'absolute', right: 0, fontSize: 9 },
  letras: { flexDirection: 'row', gap: 8, marginTop: 8 },
  letra: { flex: 1, textAlign: 'center', fontSize: 11 },
  pie: { marginTop: 14, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  pieTexto: { fontSize: 12, lineHeight: 17 },
});
