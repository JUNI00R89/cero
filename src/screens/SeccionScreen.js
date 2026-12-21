import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import GastosFijos from '../components/GastosFijos';
import Bolsillos from '../components/Bolsillos';

// Detalle de una sección que en Metas se muestra como una fila:
// "fijos" (gastos fijos), "ingresos" (ingresos fijos) o "bolsillos".
const SECCIONES = {
  fijos: { titulo: 'Gastos fijos', sub: 'Pagos que se repiten cada mes', Componente: GastosFijos },
  ingresos: { titulo: 'Ingresos fijos', sub: 'Lo que te llega cada mes', Componente: GastosFijos, props: { tipo: 'INGRESO' } },
  bolsillos: { titulo: 'Bolsillos', sub: 'Dinero apartado por cuenta', Componente: Bolsillos },
};

export default function SeccionScreen({ route, navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const seccion = SECCIONES[route.params?.seccion] ?? SECCIONES.fijos;
  const { Componente } = seccion;

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={[styles.volver, { backgroundColor: theme.surface, borderColor: theme.border }]}
          accessibilityLabel="Volver"
        >
          <Feather name="arrow-left" size={18} color={theme.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.sub, { color: theme.textMuted }]}>{seccion.sub}</Text>
          <Text style={[styles.titulo, { color: theme.textPrimary }]}>{seccion.titulo}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <Componente {...(seccion.props || {})} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 8 },
  volver: { width: 40, height: 40, borderRadius: 20, borderWidth: 0, alignItems: 'center', justifyContent: 'center' },
  sub: { fontSize: 12, fontWeight: '500' },
  titulo: { fontSize: 20, fontWeight: '800', marginTop: 2 },
});
