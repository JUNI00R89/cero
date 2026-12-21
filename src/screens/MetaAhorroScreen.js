import React, { useCallback, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import MetaAhorro from '../components/MetaAhorro';
import RetosAhorro from '../components/RetosAhorro';
import PressableScale from '../components/PressableScale';
import { obtenerGastosFijos } from '../services/gastosFijos';
import { obtenerBolsillos } from '../services/bolsillos';

export default function MetaAhorroScreen({ navigation }) {
  const { theme, formatear } = useTheme();
  const { esTablet } = useResponsiveLayout();
  const insets = useSafeAreaInsets();
  const metasRef = useRef(null);
  const [cantidadMetas, setCantidadMetas] = useState(0);
  const [fijos, setFijos] = useState({ total: 0, cantidad: 0 });
  const [ingresosFijos, setIngresosFijos] = useState({ total: 0, cantidad: 0 });
  const [bolsillos, setBolsillos] = useState({ total: 0, cantidad: 0 });

  // Resumen de gastos fijos y bolsillos para sus filas.
  useFocusEffect(useCallback(() => {
    obtenerGastosFijos()
      .then((lista) => setFijos({
        total: lista.reduce((acc, g) => acc + (Number(g.monto) || 0), 0),
        cantidad: lista.length,
      }))
      .catch(() => {});
    obtenerGastosFijos('INGRESO')
      .then((lista) => setIngresosFijos({
        total: lista.reduce((acc, g) => acc + (Number(g.monto) || 0), 0),
        cantidad: lista.length,
      }))
      .catch(() => {});
    obtenerBolsillos()
      .then((lista) => setBolsillos({
        total: lista.reduce((acc, b) => acc + (Number(b.saldo) || 0), 0),
        cantidad: lista.length,
      }))
      .catch(() => {});
  }, []));

  const filas = [
    {
      clave: 'fijos', titulo: 'Gastos fijos', icono: 'repeat', color: '#378ADD',
      valor: fijos.cantidad > 0 ? `${formatear(fijos.total)}/mes` : 'Agregar',
    },
    {
      clave: 'ingresos', titulo: 'Ingresos fijos', icono: 'trending-up', color: '#1D9E75',
      valor: ingresosFijos.cantidad > 0 ? `${formatear(ingresosFijos.total)}/mes` : 'Agregar',
    },
    {
      clave: 'bolsillos', titulo: 'Bolsillos', icono: 'package', color: '#EF9F27',
      valor: bolsillos.cantidad > 0 ? formatear(bolsillos.total) : 'Agregar',
    },
  ];

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerSub, { color: theme.textMuted }]}>
            {cantidadMetas === 0
              ? 'Define tus objetivos'
              : `${cantidadMetas} ${cantidadMetas === 1 ? 'meta activa' : 'metas activas'}`}
          </Text>
          <Text style={[styles.headerTitulo, { color: theme.textPrimary }]}>Tus metas</Text>
        </View>
        <PressableScale
          style={[styles.botonRedondo, { backgroundColor: theme.surface, borderColor: theme.border }]}
          onPress={() => metasRef.current?.abrirCrear()}
          escalaMin={0.9}
          accessibilityLabel="Nueva meta de ahorro"
        >
          <Feather name="plus" size={18} color={theme.textPrimary} />
        </PressableScale>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: 24 },
          esTablet && { maxWidth: 600, alignSelf: 'center', width: '100%' },
        ]}
      >
        <MetaAhorro ref={metasRef} onCantidad={setCantidadMetas} />

        <RetosAhorro />

        <Text style={[styles.seccion, { color: theme.textMuted }]}>Fijos y bolsillos</Text>
        <View style={[styles.grupo, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {filas.map((f, i) => (
            <TouchableOpacity
              key={f.clave}
              style={[styles.fila, i > 0 && { borderTopWidth: 1, borderTopColor: theme.border }]}
              onPress={() => navigation.navigate('Seccion', { seccion: f.clave })}
              activeOpacity={0.7}
            >
              <View style={[styles.icono, { backgroundColor: f.color + '26' }]}>
                <Feather name={f.icono} size={17} color={f.color} />
              </View>
              <Text style={[styles.filaTitulo, { color: theme.textPrimary }]}>{f.titulo}</Text>
              <Text style={[styles.filaValor, { color: theme.textSecondary }]}>{f.valor}</Text>
              <Feather name="chevron-right" size={16} color={theme.textMuted} />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 12 },
  headerSub: { fontSize: 12, fontWeight: '500' },
  headerTitulo: { fontSize: 20, fontWeight: '800', marginTop: 2 },
  botonRedondo: {
    width: 40, height: 40, borderRadius: 20, borderWidth: 0,
    justifyContent: 'center', alignItems: 'center',
  },
  scroll: { paddingTop: 0 },
  seccion: { fontSize: 12, fontWeight: '700', marginHorizontal: 20, marginTop: 18, marginBottom: 6 },
  grupo: { marginHorizontal: 16, borderRadius: 20, borderWidth: 0, overflow: 'hidden' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  icono: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  filaTitulo: { flex: 1, fontSize: 14, fontWeight: '600' },
  filaValor: { fontSize: 13 },
});
