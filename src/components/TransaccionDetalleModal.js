import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Image, ScrollView } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import { convertir, obtenerTasas, obtenerSimbolo } from '../services/tasasCambio';

const ICONOS = {
  Comida: 'coffee', Transporte: 'truck', Entretenimiento: 'film',
  Salud: 'heart', Hogar: 'home', Salario: 'briefcase', Otro: 'tag',
};

function formatFechaLarga(fechaStr) {
  if (!fechaStr) return '';
  const d = new Date(fechaStr + 'T00:00:00');
  return d.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export default function TransaccionDetalleModal({ transaccion, visible, onClose }) {
  const { theme, moneda } = useTheme();
  const navigation = useNavigation();
  const [tasas, setTasas] = useState(null);

  useEffect(() => {
    obtenerTasas().then(setTasas);
  }, []);

  if (!transaccion) return null;

  const esGasto = transaccion.tipo === 'GASTO';
  const categoria = transaccion.categoria?.nombre || 'Otro';
  const icono = ICONOS[categoria] || 'tag';

  const irAEditar = () => {
    onClose();
    navigation.navigate('AgregarTransaccion', { transaccion });
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.overlayTouch} activeOpacity={1} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={[styles.handle, { backgroundColor: theme.border }]} />

          <View style={styles.headerRow}>
            <View style={[styles.iconoBox, { backgroundColor: theme.surfaceHover }]}>
              <Feather name={icono} size={24} color={theme.textPrimary} />
            </View>
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <TouchableOpacity onPress={irAEditar} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Feather name="edit-2" size={20} color={theme.textSecondary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Feather name="x" size={22} color={theme.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>

          <Text style={[styles.monto, { color: theme.textPrimary }]}>
            {esGasto ? '−' : '+'}${Number(transaccion.monto).toLocaleString('es-CO')}
          </Text>
          {tasas && moneda !== 'COP' && (
            <Text style={[styles.montoConvertido, { color: theme.textSecondary }]}>
              {esGasto ? '−' : '+'}
              {obtenerSimbolo(moneda)}{convertir(transaccion.monto, 'COP', moneda, tasas).toLocaleString('es-CO', { maximumFractionDigits: 2 })}
            </Text>
          )}
          <Text style={[styles.descripcion, { color: theme.textSecondary }]}>
            {transaccion.descripcion}
          </Text>

          <ScrollView style={{ marginTop: 20 }}>
            <View style={[styles.detalleRow, { borderColor: theme.border }]}>
              <View style={styles.detalleLabel}>
                <Feather name={esGasto ? 'arrow-down' : 'arrow-up'} size={15} color={theme.textSecondary} />
                <Text style={[styles.detalleTexto, { color: theme.textSecondary }]}>Tipo</Text>
              </View>
              <Text style={[styles.detalleValor, { color: theme.textPrimary }]}>
                {esGasto ? 'Gasto' : 'Ingreso'}
              </Text>
            </View>

            <View style={[styles.detalleRow, { borderColor: theme.border }]}>
              <View style={styles.detalleLabel}>
                <Feather name={icono} size={15} color={theme.textSecondary} />
                <Text style={[styles.detalleTexto, { color: theme.textSecondary }]}>Categoría</Text>
              </View>
              <Text style={[styles.detalleValor, { color: theme.textPrimary }]}>{categoria}</Text>
            </View>

            <View style={[styles.detalleRow, { borderColor: theme.border }]}>
              <View style={styles.detalleLabel}>
                <Feather name="calendar" size={15} color={theme.textSecondary} />
                <Text style={[styles.detalleTexto, { color: theme.textSecondary }]}>Fecha</Text>
              </View>
              <Text style={[styles.detalleValor, { color: theme.textPrimary }]}>
                {formatFechaLarga(transaccion.fecha)}
              </Text>
            </View>

            {transaccion.hora && (
              <View style={[styles.detalleRow, { borderColor: theme.border }]}>
                <View style={styles.detalleLabel}>
                  <Feather name="clock" size={15} color={theme.textSecondary} />
                  <Text style={[styles.detalleTexto, { color: theme.textSecondary }]}>Hora</Text>
                </View>
                <Text style={[styles.detalleValor, { color: theme.textPrimary }]}>{transaccion.hora}</Text>
              </View>
            )}

            {transaccion.metodoPago && (
              <View style={[styles.detalleRow, { borderColor: theme.border }]}>
                <View style={styles.detalleLabel}>
                  <Feather name="credit-card" size={15} color={theme.textSecondary} />
                  <Text style={[styles.detalleTexto, { color: theme.textSecondary }]}>Cuenta</Text>
                </View>
                <Text style={[styles.detalleValor, { color: theme.textPrimary }]}>{transaccion.metodoPago}</Text>
              </View>
            )}

            {transaccion.bolsilloNombre && (
              <View style={[styles.detalleRow, { borderColor: theme.border }]}>
                <View style={styles.detalleLabel}>
                  <Feather name="package" size={15} color={theme.textSecondary} />
                  <Text style={[styles.detalleTexto, { color: theme.textSecondary }]}>Bolsillo</Text>
                </View>
                <Text style={[styles.detalleValor, { color: theme.textPrimary }]}>{transaccion.bolsilloNombre}</Text>
              </View>
            )}

            {transaccion.pendienteSync && (
              <View style={[styles.detalleRow, { borderColor: theme.border }]}>
                <View style={styles.detalleLabel}>
                  <Feather name="clock" size={15} color={theme.textSecondary} />
                  <Text style={[styles.detalleTexto, { color: theme.textSecondary }]}>Estado</Text>
                </View>
                <Text style={[styles.detalleValor, { color: theme.textPrimary }]}>Pendiente de sincronizar</Text>
              </View>
            )}

            {transaccion.reciboUri && (
              <View style={{ marginTop: 16 }}>
                <Text style={[styles.detalleTexto, { color: theme.textSecondary, marginBottom: 8 }]}>Recibo</Text>
                <Image source={{ uri: transaccion.reciboUri }} style={styles.recibo} resizeMode="cover" />
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  overlayTouch: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    borderWidth: 1, padding: 20, paddingBottom: 34, maxHeight: '85%',
  },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  iconoBox: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  monto: { fontSize: 34, fontWeight: '800', marginTop: 16, letterSpacing: -1 },
  descripcion: { fontSize: 15, marginTop: 4 },
  detalleRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 12, borderBottomWidth: 1,
  },
  detalleLabel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detalleTexto: { fontSize: 13 },
  detalleValor: { fontSize: 14, fontWeight: '600' },
  recibo: { width: '100%', height: 220, borderRadius: 14 },
  montoConvertido: { fontSize: 16, marginTop: 4, fontWeight: '600' },
});