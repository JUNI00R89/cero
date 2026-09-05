import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { COLORES_ACENTO } from '../constants/coloresAcento';

// Asigna un color fijo y distinto a cada categoría, tomando la misma
// paleta que ya usa el selector de color de Ajustes (COLORES_ACENTO).
// Se usa un hash simple del nombre de la categoría (en vez de la
// posición en la lista) para que una categoría SIEMPRE tenga el mismo
// color sin importar el orden en que aparezca o cuántas categorías haya
// ese día — así el color de "Comida" es el mismo hoy que la semana que
// viene, incluso si agregas o borras otras categorías.
function colorParaCategoria(nombre, modo) {
  let hash = 0;
  for (let i = 0; i < nombre.length; i++) {
    hash = (hash * 31 + nombre.charCodeAt(i)) >>> 0;
  }
  const color = COLORES_ACENTO[hash % COLORES_ACENTO.length];
  return modo === 'dark' ? color.dark : color.light;
}

export default function GraficoGastos({ transacciones }) {
  const { theme, modo } = useTheme();
  const { width } = useResponsiveLayout();

  const tamanoSvg = Math.min(width * 0.35, 180);
  const radio = tamanoSvg * 0.4;
  const grosor = tamanoSvg * 0.13;
  const circunferencia = 2 * Math.PI * radio;

  const resumen = useMemo(() => {
    const porCategoria = {};
    let totalGastos = 0;

    transacciones
      .filter((t) => t.tipo === 'GASTO')
      .forEach((t) => {
        const nombre = t.categoria?.nombre || 'Otro';
        porCategoria[nombre] = (porCategoria[nombre] || 0) + Number(t.monto);
        totalGastos += Number(t.monto);
      });

    const categorias = Object.entries(porCategoria)
      .map(([nombre, monto]) => ({
        nombre,
        monto,
        pct: totalGastos ? monto / totalGastos : 0,
        color: colorParaCategoria(nombre, modo),
      }))
      .sort((a, b) => b.monto - a.monto);

    return { categorias, totalGastos };
  }, [transacciones, modo]);

  if (resumen.categorias.length === 0) return null;

  let offsetAcumulado = 0;

  return (
    <View style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Text style={[styles.titulo, { color: theme.textPrimary }]}>Gastos por categoría</Text>

      <View style={styles.donutRow}>
        <Svg width={tamanoSvg} height={tamanoSvg} viewBox={`0 0 ${tamanoSvg} ${tamanoSvg}`}>
          <Circle
            cx={tamanoSvg / 2} cy={tamanoSvg / 2} r={radio}
            stroke={theme.border}
            strokeWidth={grosor}
            fill="none"
          />
          {resumen.categorias.map((cat) => {
            const largoArco = cat.pct * circunferencia;
            const dashoffset = -offsetAcumulado;
            offsetAcumulado += largoArco;

            return (
              <Circle
                key={cat.nombre}
                cx={tamanoSvg / 2} cy={tamanoSvg / 2} r={radio}
                stroke={cat.color}
                strokeWidth={grosor}
                strokeDasharray={`${largoArco} ${circunferencia - largoArco}`}
                strokeDashoffset={dashoffset}
                fill="none"
                rotation="-90"
                origin={`${tamanoSvg / 2}, ${tamanoSvg / 2}`}
                strokeLinecap="butt"
              />
            );
          })}
        </Svg>

        <View style={styles.leyenda}>
          {resumen.categorias.slice(0, 5).map((cat) => (
            <View key={cat.nombre} style={styles.leyendaItem}>
              <View style={[styles.dot, { backgroundColor: cat.color }]} />
              <Text style={[styles.leyendaTexto, { color: theme.textPrimary }]} numberOfLines={1}>
                {cat.nombre}
              </Text>
              <Text style={[styles.leyendaPct, { color: theme.textSecondary }]}>
                {(cat.pct * 100).toFixed(0)}%
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 14, borderWidth: 1, padding: 12, marginHorizontal: 16, marginTop: 10 },
  titulo: { fontSize: 15, fontWeight: '700', marginBottom: 12 },
  donutRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  leyenda: { flex: 1, gap: 8 },
  leyendaItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  leyendaTexto: { fontSize: 13, flex: 1 },
  leyendaPct: { fontSize: 13, fontWeight: '600' },
});