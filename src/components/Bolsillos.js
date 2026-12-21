import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Modal, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { obtenerBolsillos, crearBolsillo, editarBolsillo, eliminarBolsillo } from '../services/bolsillos';
import { BANCOS } from '../constants/bancos';

export default function Bolsillos() {
  const { theme, formatear, aCOP, montoParaEditar } = useTheme();
  const [bolsillos, setBolsillos] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editando, setEditando] = useState(null); // null = creando uno nuevo

  const [nombre, setNombre] = useState('');
  const [banco, setBanco] = useState(BANCOS[0]);
  const [saldo, setSaldo] = useState('');

  const cargar = async () => {
    const lista = await obtenerBolsillos();
    setBolsillos(lista);
  };

  useFocusEffect(useCallback(() => { cargar(); }, []));

  const abrirCrear = () => {
    setEditando(null);
    setNombre('');
    setBanco(BANCOS[0]);
    setSaldo('');
    setModalVisible(true);
  };

  const abrirEditar = (b) => {
    setEditando(b);
    setNombre(b.nombre);
    setBanco(b.banco);
    setSaldo(montoParaEditar(b.saldo));
    setModalVisible(true);
  };

  const guardar = async () => {
    if (!nombre.trim()) {
      Alert.alert('Falta el nombre', 'Ponle un nombre al bolsillo.');
      return;
    }
    if (editando) {
      await editarBolsillo(editando.id, { nombre: nombre.trim(), banco, saldo: aCOP(saldo, { original: editando.saldo }) || 0 });
    } else {
      await crearBolsillo({ nombre, banco, saldo: aCOP(saldo) || 0 });
    }
    setModalVisible(false);
    await cargar();
  };

  const confirmarEliminar = (b) => {
    Alert.alert(
      'Eliminar bolsillo',
      `¿Seguro que quieres borrar "${b.nombre}"? Las transacciones que ya lo tenían asignado no se van a borrar, solo quedará sin ese bolsillo.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar', style: 'destructive',
          onPress: async () => { await eliminarBolsillo(b.id); await cargar(); },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Feather name="package" size={16} color={theme.textSecondary} />
          <Text style={[styles.titulo, { color: theme.textSecondary }]}>Tus bolsillos</Text>
        </View>
        {/* El título grande ya está en el encabezado de la pantalla. */}
        <TouchableOpacity
          onPress={abrirCrear}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: theme.accentFade, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999 }}
        >
          <Feather name="plus" size={14} color={theme.accent} />
          <Text style={{ color: theme.accent, fontSize: 12, fontWeight: '700' }}>Nuevo</Text>
        </TouchableOpacity>
      </View>

      {bolsillos.length === 0 ? (
        <Text style={[styles.vacio, { color: theme.textMuted }]}>
          Sub-cuentas dentro de "Cuenta" — el saldo lo editas tú a mano, la app no lo recalcula sola.
        </Text>
      ) : (
        bolsillos.map((b) => (
          <TouchableOpacity
            key={b.id}
            style={[styles.fila, { borderColor: theme.border }]}
            onPress={() => abrirEditar(b)}
            activeOpacity={0.8}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.filaNombre, { color: theme.textPrimary }]}>{b.nombre}</Text>
              <Text style={[styles.filaDetalle, { color: theme.textMuted }]}>{b.banco}</Text>
            </View>
            <Text style={[styles.filaSaldo, { color: theme.accent }]}>
              {formatear(Number(b.saldo))}
            </Text>
            <TouchableOpacity onPress={() => confirmarEliminar(b)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={{ marginLeft: 10 }}>
              <Feather name="trash-2" size={16} color={theme.textMuted} />
            </TouchableOpacity>
          </TouchableOpacity>
        ))
      )}

      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.modalTitulo, { color: theme.textPrimary }]}>
              {editando ? 'Editar bolsillo' : 'Nuevo bolsillo'}
            </Text>

            <Text style={[styles.mLabel, { color: theme.textSecondary }]}>Nombre</Text>
            <TextInput
              style={[styles.mInput, { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary }]}
              placeholder="Ej: Ahorros viaje, Fondo emergencia"
              placeholderTextColor={theme.textMuted}
              value={nombre}
              onChangeText={setNombre}
            />

            <Text style={[styles.mLabel, { color: theme.textSecondary }]}>Banco</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {BANCOS.map((b) => {
                  const activo = banco === b;
                  return (
                    <TouchableOpacity
                      key={b}
                      onPress={() => setBanco(b)}
                      style={[
                        styles.chip,
                        { backgroundColor: theme.background, borderColor: theme.border },
                        activo && { backgroundColor: theme.accentFade, borderColor: theme.accent },
                      ]}
                    >
                      <Text style={{ color: activo ? theme.accent : theme.textSecondary, fontSize: 12, fontWeight: activo ? '700' : '400' }}>
                        {b}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <Text style={[styles.mLabel, { color: theme.textSecondary }]}>Saldo</Text>
            <TextInput
              style={[styles.mInput, { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary }]}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={theme.textMuted}
              value={saldo}
              onChangeText={setSaldo}
            />

            <View style={styles.modalBtns}>
              <TouchableOpacity style={[styles.modalBtn, { borderColor: theme.border }]} onPress={() => setModalVisible(false)}>
                <Text style={{ color: theme.textSecondary, fontWeight: '600' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: theme.accent }]} onPress={guardar}>
                <Text style={{ color: theme.background, fontWeight: '700' }}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 20, borderWidth: 0, padding: 16, marginHorizontal: 16, marginTop: 12, gap: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  titulo: { fontSize: 14, fontWeight: '700' },
  vacio: { fontSize: 12, lineHeight: 18 },

  fila: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 10, borderTopWidth: 1, gap: 10,
  },
  filaNombre: { fontSize: 14, fontWeight: '600' },
  filaDetalle: { fontSize: 12, marginTop: 2 },
  filaSaldo: { fontSize: 14, fontWeight: '800' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 24 },
  modalBox: { borderRadius: 18, borderWidth: 1, padding: 20, gap: 4 },
  modalTitulo: { fontSize: 16, fontWeight: '700', marginBottom: 10 },
  mLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 6, marginTop: 4 },
  mInput: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 14, marginBottom: 8 },
  chip: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1.5 },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 10 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
});