import React, { useState } from 'react';
import {
  View, Text, StyleSheet, Modal, TouchableOpacity,
  TextInput, Alert, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { montoRestante, registrarPago, eliminarUltimoPago, marcarPagada } from '../services/deudas';

const MESES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];

function formatFechaHora(fechaStr, horaStr) {
  if (!fechaStr) return '';
  const d = new Date(fechaStr + 'T00:00:00');
  const fecha = `${d.getDate()} ${MESES[d.getMonth()]}`;
  return horaStr ? `${fecha}, ${horaStr}` : fecha;
}

export default function DeudaDetalleModal({ deuda, visible, onClose, onCambio }) {
  const { theme } = useTheme();
  const [montoAbono, setMontoAbono] = useState('');
  const [guardando, setGuardando] = useState(false);

  if (!deuda) return null;

  const esMeDeben = deuda.tipo === 'ME_DEBEN';
  const restante = montoRestante(deuda);
  const abonado = Number(deuda.monto) - restante;
  const pct = deuda.monto > 0 ? Math.min((abonado / deuda.monto) * 100, 100) : 0;
  const saldada = deuda.pagado || restante <= 0;

  const abonar = async () => {
    const valor = parseFloat(montoAbono);
    if (!valor || valor <= 0) {
      Alert.alert('Monto inválido', 'Escribe un monto mayor a cero.');
      return;
    }
    if (valor > restante) {
      Alert.alert(
        'Monto mayor al restante',
        `Solo quedan $${restante.toLocaleString('es-CO')} pendientes. ¿Registrar igual $${valor.toLocaleString('es-CO')}?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Registrar igual', onPress: () => confirmarAbono(valor) },
        ]
      );
      return;
    }
    await confirmarAbono(valor);
  };

  const confirmarAbono = async (valor) => {
    setGuardando(true);
    try {
      await registrarPago(deuda.id, valor);
      setMontoAbono('');
      onCambio?.();
    } finally {
      setGuardando(false);
    }
  };

  const deshacerUltimo = () => {
    Alert.alert('Deshacer último abono', '¿Seguro que quieres eliminar el último pago registrado?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Deshacer', style: 'destructive',
        onPress: async () => { await eliminarUltimoPago(deuda.id); onCambio?.(); },
      },
    ]);
  };

  const toggleSaldada = async () => {
    await marcarPagada(deuda.id);
    onCambio?.();
  };

  const pagosOrdenados = [...(deuda.pagos || [])].reverse();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={[styles.handle, { backgroundColor: theme.border }]} />

          {/* Encabezado */}
          <View style={styles.headerRow}>
            <View style={[styles.icono, { backgroundColor: theme.surfaceHover }]}>
              <Feather name={esMeDeben ? 'arrow-down-left' : 'arrow-up-right'} size={20} color={theme.textPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.persona, { color: theme.textPrimary }]}>{deuda.persona}</Text>
              <Text style={[styles.subLabel, { color: theme.textSecondary }]}>
                {esMeDeben ? 'Te debe' : 'Le debes'}{deuda.descripcion ? ` · ${deuda.descripcion}` : ''}
              </Text>
              <Text style={[styles.subLabel, { color: theme.textMuted, marginTop: 2 }]}>
                Creada el {formatFechaHora(deuda.fecha, deuda.hora)}
              </Text>
            </View>
          </View>

          {/* Progreso */}
          <View style={[styles.progresoWrap, { backgroundColor: theme.background, borderColor: theme.border }]}>
            <View style={styles.progresoFilaTop}>
              <Text style={[styles.restanteLabel, { color: theme.textSecondary }]}>
                {saldada ? 'Saldada' : 'Restante'}
              </Text>
              <Text style={[styles.restanteMonto, { color: theme.textPrimary }]}>
                ${restante.toLocaleString('es-CO')}
              </Text>
            </View>
            <View style={[styles.barraFondo, { backgroundColor: theme.border }]}>
              <View style={[styles.barraFill, { width: `${pct}%`, backgroundColor: theme.accent }]} />
            </View>
            <Text style={[styles.progresoTexto, { color: theme.textMuted }]}>
              ${abonado.toLocaleString('es-CO')} abonado de ${Number(deuda.monto).toLocaleString('es-CO')}
            </Text>
          </View>

          {/* Registrar abono */}
          {!saldada && (
            <View style={styles.abonoRow}>
              <View style={[styles.abonoInputWrap, { backgroundColor: theme.background, borderColor: theme.border }]}>
                <Text style={[styles.abonoSimbolo, { color: theme.textPrimary }]}>$</Text>
                <TextInput
                  style={[styles.abonoInput, { color: theme.textPrimary }]}
                  placeholder="0"
                  placeholderTextColor={theme.textMuted}
                  keyboardType="numeric"
                  value={montoAbono}
                  onChangeText={setMontoAbono}
                />
              </View>
              <TouchableOpacity
                style={[styles.abonoBtn, { backgroundColor: theme.accent }, guardando && { opacity: 0.6 }]}
                onPress={abonar}
                disabled={guardando}
              >
                <Feather name="plus" size={16} color={theme.background} />
                <Text style={[styles.abonoBtnText, { color: theme.background }]}>Abonar</Text>
              </TouchableOpacity>
            </View>
          )}

          <TouchableOpacity onPress={toggleSaldada} style={styles.marcarRow}>
            <Feather name={saldada ? 'check-circle' : 'circle'} size={16} color={theme.textPrimary} />
            <Text style={[styles.marcarText, { color: theme.textSecondary }]}>
              {saldada ? 'Marcada como saldada' : 'Marcar como saldada por completo'}
            </Text>
          </TouchableOpacity>

          {/* Historial */}
          <Text style={[styles.historialLabel, { color: theme.textSecondary }]}>
            HISTORIAL DE PAGOS {pagosOrdenados.length > 0 ? `(${pagosOrdenados.length})` : ''}
          </Text>
          <ScrollView style={styles.historialScroll}>
            {pagosOrdenados.length === 0 ? (
              <Text style={[styles.sinPagos, { color: theme.textMuted }]}>Aún no se ha registrado ningún abono.</Text>
            ) : (
              pagosOrdenados.map((p, i) => (
                <View key={p.id} style={[styles.pagoFila, { borderBottomColor: theme.border }]}>
                  <View style={[styles.pagoIcono, { backgroundColor: theme.surfaceHover }]}>
                    <Feather name="check" size={12} color={theme.textPrimary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.pagoMonto, { color: theme.textPrimary }]}>
                      ${Number(p.monto).toLocaleString('es-CO')}
                    </Text>
                    <Text style={[styles.pagoFecha, { color: theme.textMuted }]}>
                      {formatFechaHora(p.fecha, p.hora)}
                    </Text>
                  </View>
                  {i === 0 && (
                    <TouchableOpacity onPress={deshacerUltimo} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Feather name="rotate-ccw" size={15} color={theme.textMuted} />
                    </TouchableOpacity>
                  )}
                </View>
              ))
            )}
          </ScrollView>

          <TouchableOpacity style={[styles.cerrarBtn, { borderColor: theme.border }]} onPress={onClose}>
            <Text style={{ color: theme.textSecondary, fontWeight: '600' }}>Cerrar</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    borderWidth: 1, padding: 20, paddingBottom: 30, maxHeight: '85%',
  },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },

  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  icono: { width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  persona: { fontSize: 17, fontWeight: '800' },
  subLabel: { fontSize: 12, marginTop: 2 },

  progresoWrap: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 8, marginBottom: 14 },
  progresoFilaTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  restanteLabel: { fontSize: 12, fontWeight: '600' },
  restanteMonto: { fontSize: 20, fontWeight: '800' },
  barraFondo: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barraFill: { height: 8, borderRadius: 4 },
  progresoTexto: { fontSize: 11 },

  abonoRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  abonoInputWrap: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, gap: 4,
  },
  abonoSimbolo: { fontSize: 16, fontWeight: '700' },
  abonoInput: { flex: 1, fontSize: 18, fontWeight: '700', paddingVertical: 10 },
  abonoBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 16, borderRadius: 12,
  },
  abonoBtnText: { fontWeight: '700', fontSize: 14 },

  marcarRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16, paddingVertical: 4 },
  marcarText: { fontSize: 13 },

  historialLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: 8 },
  historialScroll: { maxHeight: 180, marginBottom: 16 },
  sinPagos: { fontSize: 13, fontStyle: 'italic', paddingVertical: 12 },
  pagoFila: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 10, borderBottomWidth: 1,
  },
  pagoIcono: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  pagoMonto: { fontSize: 14, fontWeight: '700' },
  pagoFecha: { fontSize: 11, marginTop: 1 },

  cerrarBtn: { borderWidth: 1, borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
});