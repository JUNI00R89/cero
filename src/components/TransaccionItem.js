import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { eliminar } from '../services/offlineTransacciones';
import { convertir, obtenerTasas, obtenerSimbolo } from '../services/tasasCambio';
import TransaccionDetalleModal from './TransaccionDetalleModal';
import FadeInItem from './FadeInItem';




const ICONOS = {
  Comida: 'coffee',
  Transporte: 'truck',
  Entretenimiento: 'film',
  Salud: 'heart',
  Hogar: 'home',
  Salario: 'briefcase',
  Otro: 'tag',
};

function formatFecha(fechaStr) {
  if (!fechaStr) return '';
  const d = new Date(fechaStr + 'T00:00:00');
  return d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' });
}

export default function TransaccionItem({ transaccion, onEliminado }) {
  const { theme, moneda } = useTheme();
  const [modalVisible, setModalVisible] = useState(false);
  const [tasas, setTasas] = useState(null);

  useEffect(() => {
    obtenerTasas().then(setTasas);
  }, []);

  const esGasto = transaccion.tipo === 'GASTO';
  const categoria = transaccion.categoria?.nombre || 'Otro';
  const icono = ICONOS[categoria] || 'tag';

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
        style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }]}
        onPress={() => setModalVisible(true)}
        activeOpacity={0.7}
      >
        <View style={[styles.icono, { backgroundColor: theme.surfaceHover }]}>
          <Feather name={icono} size={19} color={theme.textPrimary} />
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
            {transaccion.fecha ? `  ·  ${formatFecha(transaccion.fecha)}` : ''}
          </Text>
        </View>

        <View style={styles.montoWrap}>
          <View style={styles.montoRow}>
            <Feather name={esGasto ? 'arrow-down' : 'arrow-up'} size={13} color={theme.textPrimary} />
            <Text style={[styles.monto, { color: theme.textPrimary }]}>
              {esGasto ? '−' : '+'}
              {tasas && moneda !== 'COP'
                ? `${obtenerSimbolo(moneda)}${convertir(transaccion.monto, 'COP', moneda, tasas).toLocaleString('es-CO', { maximumFractionDigits: 2 })}`
                : `$${Number(transaccion.monto).toLocaleString('es-CO')}`
              }
            </Text>
          </View>
          <View style={[styles.badge, { backgroundColor: theme.surfaceHover }]}>
            <Text style={[styles.badgeText, { color: theme.textSecondary }]}>
              {esGasto ? 'Gasto' : 'Ingreso'}
            </Text>
          </View>
        </View>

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
    paddingVertical: 14, paddingHorizontal: 16,
    marginHorizontal: 16, marginVertical: 4,
    borderRadius: 14, borderWidth: 1, gap: 10,
  },
  icono: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  info: { flex: 1 },
  descripcion: { fontSize: 15, fontWeight: '600', letterSpacing: 0.1 },
  meta: { fontSize: 12, marginTop: 3 },
  montoWrap: { alignItems: 'flex-end', gap: 4 },
  montoRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  monto: { fontSize: 15, fontWeight: '700', letterSpacing: 0.2 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  badgeText: { fontSize: 10, fontWeight: '600' },
  trashBtn: { padding: 4, marginLeft: 4 },
});