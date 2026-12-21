import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList,
  Modal, TextInput, Alert, KeyboardAvoidingView, Platform, Share,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { obtenerDeudas, guardarDeuda, eliminarDeuda, montoRestante } from '../services/deudas';
import { obtenerDatosPago } from '../services/datosPago';
import DeudaDetalleModal from '../components/DeudaDetalleModal';
import { fechaLocalHoy, horaLocalAhora } from '../utils/fechas';

export default function DeudasScreen({ navigation }) {
  const { theme, formatear, aCOP } = useTheme();
  const insets = useSafeAreaInsets();

  const [deudas, setDeudas] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [detalleDeuda, setDetalleDeuda] = useState(null);

  const [persona, setPersona] = useState('');
  const [monto, setMonto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [tipo, setTipo] = useState('ME_DEBEN');

  const cargar = async () => {
    const lista = await obtenerDeudas();
    setDeudas(lista);
  };

  useFocusEffect(useCallback(() => { cargar(); }, []));

  const abrirModal = (tipoInicial) => {
    setPersona('');
    setMonto('');
    setDescripcion('');
    setTipo(tipoInicial);
    setModalVisible(true);
  };

  const guardar = async () => {
    if (!persona.trim() || !monto) {
      Alert.alert('Campos incompletos', 'Completa el nombre y el monto.');
      return;
    }
    const montoCOP = aCOP(monto); // escrito en la moneda elegida
    if (!Number.isFinite(montoCOP) || montoCOP <= 0) {
      Alert.alert('Monto inválido', 'Escribe un monto mayor a cero.');
      return;
    }
    await guardarDeuda({
      persona: persona.trim(),
      monto: montoCOP,
      descripcion: descripcion.trim(),
      tipo,
      fecha: fechaLocalHoy(),
      hora: horaLocalAhora(),
    });
    setModalVisible(false);
    await cargar();
  };

  const borrar = (id) => {
    Alert.alert('Eliminar registro', '¿Seguro que quieres borrarlo? Se perderá también su historial de pagos.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive',
        onPress: async () => { await eliminarDeuda(id); setDetalleDeuda(null); await cargar(); },
      },
    ]);
  };

  const enviarRecordatorio = async (item) => {
    const datosPago = await obtenerDatosPago();
    const restante = montoRestante(item);

    let mensaje = `Hola ${item.persona}! Te escribo para recordarte el pago de ${formatear(restante)}`;
    if (item.descripcion) mensaje += ` (${item.descripcion})`;
    mensaje += '.';

    if (datosPago.metodo && datosPago.numero) {
      mensaje += `\n\nPuedes pagarme por ${datosPago.metodo}: ${datosPago.numero}`;
    }
    if (datosPago.linkQr) {
      mensaje += `\n\nO con este link: ${datosPago.linkQr}`;
    }

    try {
      await Share.share({ message: mensaje });
    } catch (e) {
      console.log('Error compartiendo:', e.message);
    }
  };

  // Al cambiar algo en el modal de detalle (nuevo abono, deshacer, etc.),
  // recargamos la lista y refrescamos también el objeto abierto en el modal.
  const alCambiarDetalle = async () => {
    const lista = await obtenerDeudas();
    setDeudas(lista);
    if (detalleDeuda) {
      const actualizada = lista.find((d) => d.id === detalleDeuda.id);
      setDetalleDeuda(actualizada || null);
    }
  };

  const pendientes = deudas.filter((d) => !d.pagado && montoRestante(d) > 0);
  const pagadas = deudas.filter((d) => d.pagado || montoRestante(d) <= 0);

  const totalMeDeben = pendientes.filter((d) => d.tipo === 'ME_DEBEN').reduce((a, d) => a + montoRestante(d), 0);
  const totalYoDebo = pendientes.filter((d) => d.tipo === 'YO_DEBO').reduce((a, d) => a + montoRestante(d), 0);

  const renderItem = ({ item }) => {
    const esMeDeben = item.tipo === 'ME_DEBEN';
    const restante = montoRestante(item);
    const abonado = Number(item.monto) - restante;
    const pct = item.monto > 0 ? Math.min((abonado / item.monto) * 100, 100) : 0;
    const saldada = item.pagado || restante <= 0;

    return (
      <TouchableOpacity
        style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, saldada && { opacity: 0.5 }]}
        onPress={() => setDetalleDeuda(item)}
        activeOpacity={0.75}
      >
        <View style={styles.cardTop}>
          <View style={[styles.icono, { backgroundColor: theme.surfaceHover }]}>
            <Feather name={esMeDeben ? 'arrow-down-left' : 'arrow-up-right'} size={18} color={theme.textPrimary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.persona, { color: theme.textPrimary }, saldada && { textDecorationLine: 'line-through' }]}>
              {item.persona}
            </Text>
            <Text style={[styles.desc, { color: theme.textSecondary }]} numberOfLines={1}>
              {esMeDeben ? 'Te debe' : 'Le debes'}{item.descripcion ? ` · ${item.descripcion}` : ''}
            </Text>
          </View>
          <Text style={[styles.monto, { color: theme.textPrimary }]}>
            {formatear(restante)}
          </Text>
          {esMeDeben && !saldada && (
            <TouchableOpacity
              onPress={(e) => { e.stopPropagation(); enviarRecordatorio(item); }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Feather name="send" size={17} color={theme.textPrimary} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={(e) => { e.stopPropagation(); borrar(item.id); }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Feather name="trash-2" size={16} color={theme.textMuted} />
          </TouchableOpacity>
        </View>

        {abonado > 0 && !saldada && (
          <View style={[styles.barraFondo, { backgroundColor: theme.border }]}>
            <View style={[styles.barraFill, { width: `${pct}%`, backgroundColor: theme.accent }]} />
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <View style={[styles.header, { paddingTop: insets.top + 10, borderColor: theme.border }]}>
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Feather name="arrow-left" size={20} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitulo, { color: theme.textPrimary }]}>Préstamos</Text>
        <View style={styles.backBtn} />
      </View>

      <View style={styles.resumenRow}>
        <View style={[styles.resumenCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Feather name="arrow-down-left" size={16} color={theme.textPrimary} />
          <Text style={[styles.resumenLabel, { color: theme.textSecondary }]}>Te deben</Text>
          <Text style={[styles.resumenMonto, { color: theme.textPrimary }]}>
            {formatear(totalMeDeben)}
          </Text>
        </View>
        <View style={[styles.resumenCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Feather name="arrow-up-right" size={16} color={theme.textPrimary} />
          <Text style={[styles.resumenLabel, { color: theme.textSecondary }]}>Debes</Text>
          <Text style={[styles.resumenMonto, { color: theme.textPrimary }]}>
            {formatear(totalYoDebo)}
          </Text>
        </View>
      </View>

      <FlatList
        data={[...pendientes, ...pagadas]}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Feather name="users" size={32} color={theme.textSecondary} />
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>Aún no tienes registros</Text>
          </View>
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
      />

      <View style={[styles.fabRow, { paddingBottom: insets.bottom + 16 }]}>
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: theme.surface, borderColor: theme.border }]}
          onPress={() => abrirModal('ME_DEBEN')}
        >
          <Feather name="arrow-down-left" size={16} color={theme.textPrimary} />
          <Text style={[styles.fabLabel, { color: theme.textPrimary }]}>Me deben</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: theme.accent }]}
          onPress={() => abrirModal('YO_DEBO')}
        >
          <Feather name="arrow-up-right" size={16} color={theme.background} />
          <Text style={[styles.fabLabel, { color: theme.background }]}>Yo debo</Text>
        </TouchableOpacity>
      </View>

      {/* Modal crear nuevo registro */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setModalVisible(false)} />
          <View style={[styles.modalSheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={[styles.handle, { backgroundColor: theme.border }]} />
            <Text style={[styles.modalTitulo, { color: theme.textPrimary }]}>
              {tipo === 'ME_DEBEN' ? 'Registrar quién te debe' : 'Registrar a quién le debes'}
            </Text>

            <Text style={[styles.label, { color: theme.textSecondary }]}>Nombre</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary }]}
              placeholder="Ej: Juan, María…"
              placeholderTextColor={theme.textMuted}
              value={persona}
              onChangeText={setPersona}
            />

            <Text style={[styles.label, { color: theme.textSecondary }]}>Monto</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary }]}
              placeholder="0"
              placeholderTextColor={theme.textMuted}
              keyboardType="numeric"
              value={monto}
              onChangeText={setMonto}
            />

            <Text style={[styles.label, { color: theme.textSecondary }]}>Motivo (opcional)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary }]}
              placeholder="Ej: Almuerzo, préstamo…"
              placeholderTextColor={theme.textMuted}
              value={descripcion}
              onChangeText={setDescripcion}
            />

            <View style={styles.modalBtns}>
              <TouchableOpacity style={[styles.btnCancelar, { borderColor: theme.border }]} onPress={() => setModalVisible(false)}>
                <Text style={{ color: theme.textSecondary, fontWeight: '600' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btnGuardar, { backgroundColor: theme.accent }]} onPress={guardar}>
                <Text style={{ color: theme.background, fontWeight: '700' }}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal de detalle: historial de pagos + abonar */}
      <DeudaDetalleModal
        deuda={detalleDeuda}
        visible={!!detalleDeuda}
        onClose={() => setDetalleDeuda(null)}
        onCambio={alCambiarDetalle}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1,
  },
  backBtn: { width: 36, height: 36, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerTitulo: { fontSize: 16, fontWeight: '700' },

  resumenRow: { flexDirection: 'row', gap: 10, padding: 16, paddingBottom: 0 },
  resumenCard: { flex: 1, borderRadius: 20, borderWidth: 0, padding: 12, gap: 4 },
  resumenLabel: { fontSize: 11 },
  resumenMonto: { fontSize: 18, fontWeight: '800' },

  card: {
    padding: 12, borderRadius: 20, borderWidth: 0, marginBottom: 8, gap: 8,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icono: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  persona: { fontSize: 15, fontWeight: '600' },
  desc: { fontSize: 12, marginTop: 2 },
  monto: { fontSize: 15, fontWeight: '700' },

  barraFondo: { height: 5, borderRadius: 3, overflow: 'hidden', marginLeft: 52 },
  barraFill: { height: 5, borderRadius: 3 },

  emptyWrap: { alignItems: 'center', marginTop: 60, gap: 8 },
  emptyText: { fontSize: 14 },

  fabRow: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12,
  },
  fab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: 16, borderWidth: 1,
  },
  fabLabel: { fontWeight: '700', fontSize: 14 },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  modalSheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, padding: 20, paddingBottom: 34 },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  modalTitulo: { fontSize: 17, fontWeight: '800', marginBottom: 16 },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 6, marginTop: 4 },
  input: { borderWidth: 1, borderRadius: 12, padding: 13, fontSize: 15, marginBottom: 4 },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 16 },
  btnCancelar: { flex: 1, paddingVertical: 14, borderRadius: 14, borderWidth: 1, alignItems: 'center' },
  btnGuardar: { flex: 2, paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
});