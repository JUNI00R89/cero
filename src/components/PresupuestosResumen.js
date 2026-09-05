import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import { obtenerPresupuestos } from '../services/presupuestos';
import { notificarPresupuestoExcedido } from '../services/notificaciones';

const COLOR_ALERTA = '#FF3B30';
const COLOR_ADVERTENCIA = '#FF9500';

function mesActualISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function PresupuestosResumen({ transacciones }) {
  const { theme } = useTheme();
  const [presupuestos, setPresupuestos] = useState({});

  useFocusEffect(
    useCallback(() => {
      obtenerPresupuestos().then(setPresupuestos);
    }, [])
  );

  const filas = useMemo(() => {
    const mes = mesActualISO();
    const categorias = Object.keys(presupuestos);
    if (categorias.length === 0) return [];

    return categorias.map((categoria) => {
      const gastado = transacciones
        .filter((t) =>
          t.tipo === 'GASTO' &&
          t.categoria?.nombre === categoria &&
          t.fecha?.startsWith(mes)
        )
        .reduce((acc, t) => acc + Number(t.monto), 0);

      const limite = presupuestos[categoria];
      const pct = limite > 0 ? Math.min((gastado / limite) * 100, 100) : 0;
      const excedido = gastado > limite;

      return { categoria, gastado, limite, pct, excedido };
    });
  }, [presupuestos, transacciones]);

  useEffect(() => {
    filas.forEach(async (f) => {
      if (!f.excedido) return;
      const yaAvisado = await AsyncStorage.getItem(`ALERTA_PRESUPUESTO_${f.categoria}_${mesActualISO()}`);
      if (yaAvisado) return;
      await notificarPresupuestoExcedido(f.categoria, f.gastado, f.limite);
      await AsyncStorage.setItem(`ALERTA_PRESUPUESTO_${f.categoria}_${mesActualISO()}`, 'true');
    });
  }, [filas]);

  if (filas.length === 0) return null;

  return (
    <View style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.header}>
        <Feather name="target" size={16} color={theme.textPrimary} />
        <Text style={[styles.titulo, { color: theme.textPrimary }]}>Presupuestos del mes</Text>
      </View>

      {filas.map((f) => {
        const colorBarra = f.excedido
          ? COLOR_ALERTA
          : f.pct >= 80
            ? COLOR_ADVERTENCIA
            : theme.accent;

        return (
          <View key={f.categoria} style={styles.fila}>
            <View style={styles.filaHeader}>
              <Text style={[styles.categoria, { color: theme.textPrimary }]}>{f.categoria}</Text>
              <Text style={[styles.montos, { color: f.excedido ? COLOR_ALERTA : theme.textSecondary }]}>
                ${f.gastado.toLocaleString('es-CO')} / ${f.limite.toLocaleString('es-CO')}
              </Text>
            </View>
            <View style={[styles.barraFondo, { backgroundColor: theme.border }]}>
              <View style={[styles.barraFill, { width: `${f.pct}%`, backgroundColor: colorBarra }]} />
            </View>
            {f.excedido && (
              <Text style={[styles.alertaTexto, { color: COLOR_ALERTA }]}>
                Superaste el límite en ${(f.gastado - f.limite).toLocaleString('es-CO')}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 14, borderWidth: 1, padding: 12, marginHorizontal: 16, marginTop: 10, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  titulo: { fontSize: 14, fontWeight: '700' },
  fila: { gap: 6 },
  filaHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  categoria: { fontSize: 13, fontWeight: '600' },
  montos: { fontSize: 12 },
  barraFondo: { height: 6, borderRadius: 3, overflow: 'hidden' },
  barraFill: { height: 6, borderRadius: 3 },
  alertaTexto: { fontSize: 11, fontWeight: '600' },
});