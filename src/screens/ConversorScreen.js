import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TextInput,
  TouchableOpacity, ScrollView, ActivityIndicator, Modal, FlatList,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { MONEDAS, obtenerTasas, convertir, obtenerSimbolo } from '../services/tasasCambio';
import SeccionMercado from '../components/SeccionMercado';

export default function ConversorScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  const [monto, setMonto] = useState('');
  const [origen, setOrigen] = useState('COP');
  const [destino, setDestino] = useState('USD');
  const [tasas, setTasas] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [fechaTasas, setFechaTasas] = useState(null);
  const [selectorAbierto, setSelectorAbierto] = useState(null); // 'origen' | 'destino' | null

  useEffect(() => {
    setCargando(true);
    obtenerTasas().then((t) => {
      setTasas(t);
      setCargando(false);
      setFechaTasas(new Date().toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }));
    });
  }, []);

  const intercambiar = () => {
    setOrigen(destino);
    setDestino(origen);
  };

  const elegirMoneda = (key) => {
    if (selectorAbierto === 'origen') setOrigen(key);
    else if (selectorAbierto === 'destino') setDestino(key);
    setSelectorAbierto(null);
  };

  const resultado = monto && tasas
    ? convertir(parseFloat(monto.replace(/,/g, '')), origen, destino, tasas)
    : null;

  const tasaDirecta = tasas
    ? convertir(1, origen, destino, tasas)
    : null;

  const monedaOrigen = MONEDAS.find((m) => m.key === origen);
  const monedaDestino = MONEDAS.find((m) => m.key === destino);

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 14, borderBottomColor: theme.border }]}>
        {navigation?.canGoBack() ? (
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Volver"
          >
            <Feather name="arrow-left" size={22} color={theme.textPrimary} />
          </TouchableOpacity>
        ) : (
          <Feather name="refresh-cw" size={20} color={theme.textPrimary} />
        )}
        <Text style={[styles.headerTitulo, { color: theme.textPrimary }]}>Conversor</Text>
        {fechaTasas && (
          <Text style={[styles.headerFecha, { color: theme.textMuted }]}>
            Tasas al {fechaTasas}
          </Text>
        )}
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}>
        {cargando ? (
          <View style={styles.cargandoWrap}>
            <ActivityIndicator color={theme.textPrimary} />
            <Text style={[styles.cargandoText, { color: theme.textSecondary }]}>Cargando tasas...</Text>
          </View>
        ) : (
          <>
            {/* Tarjeta de intercambio */}
            <View style={styles.swapCard}>
              {/* Origen */}
              <View style={[styles.divisaBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>DE</Text>
                <View style={styles.divisaContenido}>
                  <TouchableOpacity
                    style={[styles.pillMoneda, { backgroundColor: theme.background, borderColor: theme.border }]}
                    onPress={() => setSelectorAbierto('origen')}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.pillCodigo, { color: theme.textPrimary }]}>{origen}</Text>
                    <Feather name="chevron-down" size={14} color={theme.textSecondary} />
                  </TouchableOpacity>
                  <TextInput
                    style={[styles.montoInput, { color: theme.textPrimary }]}
                    value={monto}
                    onChangeText={setMonto}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={theme.textMuted}
                  />
                </View>
              </View>

              {/* Botón intercambiar, centrado y superpuesto */}
              <View style={styles.swapBtnWrap}>
                <TouchableOpacity
                  style={[styles.swapBtn, { backgroundColor: theme.accent, borderColor: theme.background }]}
                  onPress={intercambiar}
                  activeOpacity={0.85}
                >
                  <Feather name="arrow-down" size={18} color={theme.background} />
                </TouchableOpacity>
              </View>

              {/* Destino */}
              <View style={[styles.divisaBox, { backgroundColor: theme.surface, borderColor: theme.border, marginTop: -14 }]}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>A</Text>
                <View style={styles.divisaContenido}>
                  <TouchableOpacity
                    style={[styles.pillMoneda, { backgroundColor: theme.background, borderColor: theme.border }]}
                    onPress={() => setSelectorAbierto('destino')}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.pillCodigo, { color: theme.textPrimary }]}>{destino}</Text>
                    <Feather name="chevron-down" size={14} color={theme.textSecondary} />
                  </TouchableOpacity>
                  <Text style={[styles.montoResultado, { color: resultado !== null ? theme.textPrimary : theme.textMuted }]} numberOfLines={1}>
                    {resultado !== null
                      ? resultado.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                      : '0'}
                  </Text>
                </View>
              </View>
            </View>

            {tasaDirecta !== null && (
              <Text style={[styles.tasaInline, { color: theme.textMuted }]}>
                1 {origen} = {tasaDirecta.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} {destino}
              </Text>
            )}

            {/* Tabla de referencia rápida */}
            {tasaDirecta !== null && (
              <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Text style={[styles.label, { color: theme.textSecondary }]}>REFERENCIA RÁPIDA</Text>
                {[1, 10, 100, 1000, 10000, 100000].map((val, i) => {
                  const conv = convertir(val, origen, destino, tasas);
                  return (
                    <View
                      key={val}
                      style={[
                        styles.tablaFila,
                        { borderBottomColor: theme.border },
                        i % 2 === 1 && { backgroundColor: theme.surfaceHover, marginHorizontal: -16, paddingHorizontal: 16 },
                      ]}
                    >
                      <Text style={[styles.tablaOrigen, { color: theme.textSecondary }]}>
                        {obtenerSimbolo(origen)}{val.toLocaleString('es-CO')} {origen}
                      </Text>
                      <Feather name="arrow-right" size={12} color={theme.textMuted} />
                      <Text style={[styles.tablaDestino, { color: theme.textPrimary }]}>
                        {obtenerSimbolo(destino)}{conv.toLocaleString('es-CO', { maximumFractionDigits: 2 })} {destino}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}

            {/* Mercado — solo aparece si hay conexión a internet */}
            <SeccionMercado />
          </>
        )}
      </ScrollView>

      {/* Selector de moneda (modal) */}
      <Modal visible={!!selectorAbierto} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setSelectorAbierto(null)}
        >
          <View style={[styles.modalSheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={[styles.modalHandle, { backgroundColor: theme.border }]} />
            <Text style={[styles.modalTitulo, { color: theme.textPrimary }]}>
              Elegir moneda {selectorAbierto === 'origen' ? 'de origen' : 'de destino'}
            </Text>
            <FlatList
              data={MONEDAS}
              keyExtractor={(m) => m.key}
              renderItem={({ item }) => {
                const activo = (selectorAbierto === 'origen' ? origen : destino) === item.key;
                return (
                  <TouchableOpacity
                    style={[styles.opcionMoneda, { borderColor: theme.border }]}
                    onPress={() => elegirMoneda(item.key)}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.opcionSimbolo, { backgroundColor: theme.background }]}>
                      <Text style={{ color: theme.textPrimary, fontWeight: '700' }}>{item.simbolo}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.opcionCodigo, { color: theme.textPrimary }]}>{item.key}</Text>
                      <Text style={[styles.opcionLabel, { color: theme.textSecondary }]}>{item.label}</Text>
                    </View>
                    {activo && <Feather name="check" size={18} color={theme.accent} />}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: 16, paddingBottom: 14,
    borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  headerTitulo: { fontSize: 20, fontWeight: '800', flex: 1 },
  headerFecha: { fontSize: 11 },

  scroll: { padding: 16, gap: 12 },

  cargandoWrap: { alignItems: 'center', paddingTop: 60, gap: 12 },
  cargandoText: { fontSize: 14 },

  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 4 },

  label: { fontSize: 10, fontWeight: '700', letterSpacing: 1.2 },

  swapCard: { gap: 0 },
  divisaBox: {
    borderRadius: 18, borderWidth: 1, padding: 16, gap: 10,
  },
  divisaContenido: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pillMoneda: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 12, borderWidth: 1,
  },
  pillCodigo: { fontSize: 14, fontWeight: '700' },
  montoInput: { flex: 1, fontSize: 30, fontWeight: '800', letterSpacing: -1, textAlign: 'right' },
  montoResultado: { flex: 1, fontSize: 30, fontWeight: '800', letterSpacing: -1, textAlign: 'right' },

  swapBtnWrap: { alignItems: 'center', zIndex: 2 },
  swapBtn: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 4, marginTop: -14, marginBottom: -14,
  },

  tasaInline: { fontSize: 12, textAlign: 'center', marginTop: 4 },

  tablaFila: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', gap: 8,
    paddingVertical: 10, borderBottomWidth: 1,
  },
  tablaOrigen: { fontSize: 13, flex: 1 },
  tablaDestino: { fontSize: 13, fontWeight: '600', flex: 1, textAlign: 'right' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalSheet: {
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    borderWidth: 1, padding: 20, paddingBottom: 34, maxHeight: '70%',
  },
  modalHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  modalTitulo: { fontSize: 16, fontWeight: '700', marginBottom: 16 },

  opcionMoneda: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 12, borderBottomWidth: 1,
  },
  opcionSimbolo: {
    width: 40, height: 40, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  opcionCodigo: { fontSize: 15, fontWeight: '700' },
  opcionLabel: { fontSize: 12, marginTop: 1 },
});