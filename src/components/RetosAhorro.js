import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import {
  TIPOS_RETO, obtenerRetos, iniciarReto, cerrarReto, marcarSemanaAhorrada, BASE_52_SEMANAS,
} from '../services/retos';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const formatearDia = (f) => `${Number(f.slice(8, 10))} ${MESES[Number(f.slice(5, 7)) - 1]}`;

// Sección "Retos de ahorro" de la pestaña Metas: los retos en curso con su
// avance y, debajo, los que se pueden empezar.
export default function RetosAhorro() {
  const { theme, formatear } = useTheme();
  const [retos, setRetos] = useState([]);

  const cargar = useCallback(() => {
    obtenerRetos().then(setRetos).catch(() => setRetos([]));
  }, []);

  useFocusEffect(cargar);

  const info = (tipo) => TIPOS_RETO.find((t) => t.tipo === tipo) || TIPOS_RETO[0];

  const textoAvance = (r) => {
    const d = r.detalle || {};
    switch (r.tipo) {
      case 'sin_hormiga':
        if (r.estado === 'logrado') return '¡Una semana completa sin gastos hormiga!';
        if (r.estado === 'fallido') return `Hubo un gasto hormiga el día ${d.dia}. Puedes intentarlo de nuevo.`;
        return `Día ${d.dia} de 7 sin gastos hormiga`;
      case 'dias_sin_gastar':
        if (r.estado === 'logrado') return '¡Lograste 3 días sin gastar!';
        if (r.estado === 'fallido') return `Lograste ${d.logrados} de ${d.meta}. Ya no alcanzan los días.`;
        return `${d.logrados} de ${d.meta} días sin gastar`;
      case 'menos_que_semana':
        if (r.estado === 'logrado') return `¡Gastaste ${formatear(d.gastado)}, menos que la semana anterior!`;
        if (r.estado === 'fallido') return `Pasaste el límite: ${formatear(d.gastado)} de ${formatear(d.limite)}.`;
        return `${formatear(d.gastado)} de ${formatear(d.limite)} · día ${d.dia} de 7`;
      case '52_semanas':
        if (r.estado === 'logrado') return `¡Completaste las 52 semanas! Ahorraste ${formatear(d.ahorrado)}.`;
        return `${d.hechas} de 52 semanas · ${formatear(d.ahorrado)} ahorrado`;
      default:
        return '';
    }
  };

  const empezar = async (tipo) => {
    const res = await iniciarReto(tipo);
    if (!res.ok) Alert.alert('No se pudo empezar', res.motivo);
    cargar();
  };

  const abandonar = (r) => {
    if (r.estado !== 'activo') {
      cerrarReto(r.id).then(cargar);
      return;
    }
    Alert.alert('¿Abandonar el reto?', info(r.tipo).titulo, [
      { text: 'Seguir', style: 'cancel' },
      { text: 'Abandonar', style: 'destructive', onPress: () => cerrarReto(r.id).then(cargar) },
    ]);
  };

  const marcarSemana = async (r) => {
    await marcarSemanaAhorrada(r.id);
    cargar();
  };

  // La descripción del reto de 52 semanas lleva montos: se arma en la moneda elegida.
  const descripcion = (t) => (t.tipo === '52_semanas'
    ? `Cada semana ahorras un poco más: ${formatear(BASE_52_SEMANAS)}, ${formatear(BASE_52_SEMANAS * 2)}, ${formatear(BASE_52_SEMANAS * 3)}… y al final del año suma ${formatear(BASE_52_SEMANAS * 1378)}.`
    : t.desc);

  const disponibles = TIPOS_RETO.filter((t) => !retos.some((r) => r.tipo === t.tipo));

  return (
    <View>
      <Text style={[styles.seccion, { color: theme.textMuted }]}>Retos de ahorro</Text>

      {retos.map((r) => {
        const t = info(r.tipo);
        const color = r.estado === 'fallido' ? theme.textMuted : r.estado === 'logrado' ? theme.accent : t.color;
        return (
          <View key={r.id} style={[styles.tarjeta, { backgroundColor: theme.surface }]}>
            <View style={styles.fila}>
              <View style={[styles.icono, { backgroundColor: color + '26' }]}>
                <Feather name={r.estado === 'logrado' ? 'award' : r.estado === 'fallido' ? 'x' : t.icono} size={17} color={color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.titulo, { color: theme.textPrimary }]}>{t.titulo}</Text>
                <Text style={[styles.detalle, { color: r.estado === 'activo' ? theme.textSecondary : color }]}>
                  {textoAvance(r)}
                </Text>
              </View>
              <TouchableOpacity onPress={() => abandonar(r)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Feather name="x" size={16} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={[styles.barra, { backgroundColor: theme.surfaceHover }]}>
              <View style={[styles.relleno, { width: `${Math.round(r.progreso * 100)}%`, backgroundColor: color }]} />
            </View>
            {r.tipo === '52_semanas' && r.estado === 'activo' && r.detalle.alDia && (
              <Text style={[styles.detalle, { color: theme.textMuted, textAlign: 'center' }]}>
                Semana {r.detalle.semanaActual} lista. La siguiente empieza el {formatearDia(r.detalle.proximaSemana)}.
              </Text>
            )}
            {r.tipo === '52_semanas' && r.estado === 'activo' && !r.detalle.alDia && (
              <TouchableOpacity
                style={[styles.boton, { backgroundColor: t.color + '26' }]}
                onPress={() => marcarSemana(r)}
                activeOpacity={0.8}
              >
                <Feather name="check" size={14} color={t.color} />
                <Text style={[styles.botonTexto, { color: t.color }]}>
                  Ahorré {formatear(r.detalle.siguiente)} (semana {r.detalle.hechas + 1})
                </Text>
              </TouchableOpacity>
            )}
          </View>
        );
      })}

      {disponibles.length > 0 && (
        <View style={[styles.grupo, { backgroundColor: theme.surface }]}>
          {disponibles.map((t, i) => (
            <View
              key={t.tipo}
              style={[styles.fila, styles.filaGrupo, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border }]}
            >
              <View style={[styles.icono, { backgroundColor: t.color + '26' }]}>
                <Feather name={t.icono} size={17} color={t.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.titulo, { color: theme.textPrimary }]}>{t.titulo}</Text>
                <Text style={[styles.detalle, { color: theme.textMuted }]}>{descripcion(t)}</Text>
              </View>
              <TouchableOpacity
                style={[styles.empezar, { backgroundColor: theme.accentFade }]}
                onPress={() => empezar(t.tipo)}
                activeOpacity={0.8}
              >
                <Text style={[styles.empezarTexto, { color: theme.accent }]}>Empezar</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  seccion: { fontSize: 12, fontWeight: '700', marginHorizontal: 20, marginTop: 18, marginBottom: 6 },
  tarjeta: { marginHorizontal: 16, marginBottom: 8, borderRadius: 20, padding: 14, gap: 10 },
  grupo: { marginHorizontal: 16, borderRadius: 20, overflow: 'hidden' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  filaGrupo: { paddingHorizontal: 14, paddingVertical: 12 },
  icono: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontSize: 14, fontWeight: '600' },
  detalle: { fontSize: 12, lineHeight: 17, marginTop: 3 },
  barra: { height: 6, borderRadius: 3, overflow: 'hidden' },
  relleno: { height: 6, borderRadius: 3 },
  boton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 9, borderRadius: 999,
  },
  botonTexto: { fontSize: 13, fontWeight: '700' },
  empezar: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999 },
  empezarTexto: { fontSize: 12, fontWeight: '700' },
});
