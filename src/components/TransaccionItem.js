import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { eliminar } from '../services/offlineTransacciones';
import TransaccionDetalleModal from './TransaccionDetalleModal';
import FadeInItem from './FadeInItem';
import { estiloCategoria, coloresFlujo } from '../constants/coloresCategoria';

// Esquinas según el lugar del movimiento dentro de su grupo del día, para que
// los movimientos de un mismo día se vean como una sola tarjeta.
const RADIO = 16;
function formaGrupo(posicion) {
  switch (posicion) {
    case 'primero': return { borderTopLeftRadius: RADIO, borderTopRightRadius: RADIO, marginVertical: 0 };
    // Sin bordes: los movimientos del mismo día se separan con una línea fina.
    case 'medio': return { marginVertical: 0, borderTopWidth: StyleSheet.hairlineWidth };
    case 'ultimo': return { borderBottomLeftRadius: RADIO, borderBottomRightRadius: RADIO, marginVertical: 0, borderTopWidth: StyleSheet.hairlineWidth };
    case 'unico': return { borderRadius: RADIO, marginVertical: 0 };
    default: return { borderRadius: 14 };
  }
}

function formatFecha(fechaStr) {
  if (!fechaStr) return '';
  const d = new Date(fechaStr + 'T00:00:00');
  return d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' });
}

export default function TransaccionItem({ transaccion, onEliminado, posicion, mostrarFecha = true }) {
  const { theme, modo, formatear } = useTheme();
  const flujo = coloresFlujo(modo);
  const [modalVisible, setModalVisible] = useState(false);

  const esGasto = transaccion.tipo === 'GASTO';
  const cat = estiloCategoria(transaccion.categoria);
  const categoria = cat.nombre;
  const detalle = mostrarFecha
    ? (transaccion.fecha ? formatFecha(transaccion.fecha) : '')
    : (transaccion.hora ? String(transaccion.hora).slice(0, 5) : '');

  const confirmarEliminar = () => {
    Alert.alert(
      'Eliminar transacción',
      '¿Seguro que quieres borrarla?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await eliminar(transaccion.id);
              onEliminado?.(transaccion.id);
            } catch (error) {
              Alert.alert('Error', 'No se pudo eliminar la transacción');
            }
          },
        },
      ]
    );
  };

  return (
    <FadeInItem>
      <TouchableOpacity
        style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }, formaGrupo(posicion)]}
        onPress={() => setModalVisible(true)}
        activeOpacity={0.7}
      >
        <View style={[styles.icono, { backgroundColor: cat.fondo }]}>
          <Feather name={cat.icono} size={18} color={cat.color} />
        </View>

        <View style={styles.info}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={[styles.descripcion, { color: theme.textPrimary }]} numberOfLines={1}>
              {transaccion.descripcion}
            </Text>

            {transaccion.reciboUri && (
              <Feather name="paperclip" size={12} color={theme.textMuted} />
            )}
            {transaccion.pendienteSync && (
              <Feather name="clock" size={12} color={theme.textMuted} />
            )}
          </View>
          <Text style={[styles.meta, { color: theme.textSecondary }]}>
            {categoria}
            {detalle ? `  ·  ${detalle}` : ''}
          </Text>
        </View>

        <Text style={[styles.monto, { color: esGasto ? theme.textPrimary : flujo.ingreso }]}>
          {esGasto ? '−' : '+'}
          {formatear(transaccion.monto)}
        </Text>

        <TouchableOpacity
          onPress={confirmarEliminar}
          style={styles.trashBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Feather name="trash-2" size={17} color={theme.textMuted} />
        </TouchableOpacity>
      </TouchableOpacity>

      <TransaccionDetalleModal
        transaccion={transaccion}
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
      />
    </FadeInItem>
  );
}

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 12, paddingHorizontal: 14,
    marginHorizontal: 16, marginVertical: 4,
    gap: 12,
  },
  icono: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  info: { flex: 1 },
  descripcion: { fontSize: 15, fontWeight: '600', letterSpacing: 0.1 },
  meta: { fontSize: 12, marginTop: 3 },
  monto: { fontSize: 15, fontWeight: '700', letterSpacing: 0.2 },
  trashBtn: { padding: 4, marginLeft: 4 },
});