import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import EncabezadoPantalla from '../components/EncabezadoPantalla';
import { obtenerResumenAlmacenamiento } from '../services/almacenamiento';

function formatoTamano(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

const ICONOS = {
  TX_CACHE_V1: 'list',
  RECORDATORIOS_V1: 'calendar',
  DEUDAS_V1: 'users',
  DATOS_PAGO_V1: 'credit-card',
  META_AHORRO_V1: 'flag',
  PRESUPUESTOS_V1: 'target',
  APP_PIN_V1: 'lock',
  APP_BLOQUEO_ACTIVO_V1: 'shield',
  TASAS_CAMBIO_V1: 'refresh-cw',
  ALERTAS_PRESUPUESTO_GRUPO: 'bell',
};

export default function AlmacenamientoScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [resumen, setResumen] = useState(null);
  const [cargando, setCargando] = useState(true);

  const cargar = async () => {
    setCargando(true);
    const r = await obtenerResumenAlmacenamiento();
    setResumen(r);
    setCargando(false);
  };

  useFocusEffect(useCallback(() => { cargar(); }, []));

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <EncabezadoPantalla
        titulo="Almacenamiento"
        subtitulo="Lo que Cero guarda en tu celular"
        onVolver={navigation?.canGoBack() ? () => navigation.goBack() : undefined}
      />

      {cargando ? (
        <View style={styles.cargandoWrap}>
          <ActivityIndicator color={theme.textPrimary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}>
          <View style={[styles.totalCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.totalLabel, { color: theme.textSecondary }]}>Total ocupado en tu celular</Text>
            <Text style={[styles.totalValor, { color: theme.accent }]}>{formatoTamano(resumen.totalBytes)}</Text>
            <Text style={[styles.totalHint, { color: theme.textMuted }]}>
              {resumen.totalClaves} tipos de dato guardados
            </Text>
          </View>

          <TouchableOpacity onPress={cargar} style={[styles.refrescarBtn, { borderColor: theme.border }]} activeOpacity={0.8}>
            <Feather name="refresh-cw" size={14} color={theme.textSecondary} />
            <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '600' }}>Actualizar</Text>
          </TouchableOpacity>

          {resumen.items.map((item) => (
            <View key={item.key} style={[styles.fila, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <View style={[styles.icono, { backgroundColor: theme.surfaceHover }]}>
                <Feather name={ICONOS[item.key] || 'database'} size={16} color={theme.textPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.filaTitulo, { color: theme.textPrimary }]}>{item.etiqueta}</Text>
                {item.registros !== null && (
                  <Text style={[styles.filaSub, { color: theme.textMuted }]}>
                    {item.registros} {item.registros === 1 ? 'registro' : 'registros'}
                  </Text>
                )}
              </View>
              <Text style={[styles.filaTamano, { color: theme.textSecondary }]}>{formatoTamano(item.bytes)}</Text>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1 },
  headerTitulo: { fontSize: 18, fontWeight: '800' },
  cargandoWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, gap: 10 },

  totalCard: { borderRadius: 20, borderWidth: 0, padding: 20, alignItems: 'center', gap: 4 },
  totalLabel: { fontSize: 12 },
  totalValor: { fontSize: 30, fontWeight: '800' },
  totalHint: { fontSize: 12 },

  refrescarBtn: {
    flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 6,
    borderWidth: 1, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 14, marginTop: 4,
  },

  fila: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: 20, borderWidth: 0, padding: 12,
  },
  icono: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  filaTitulo: { fontSize: 13, fontWeight: '600' },
  filaSub: { fontSize: 11, marginTop: 2 },
  filaTamano: { fontSize: 13, fontWeight: '700' },
});