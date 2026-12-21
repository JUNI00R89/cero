import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, Switch, Modal,
  TextInput, TouchableOpacity, Alert,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import {
  tieneBloqueoActivo,
  activarBloqueo,
  desactivarBloqueo,
  hayBiometriaDisponible,
} from '../services/bloqueo';

export default function ConfigBloqueo() {
  const { theme } = useTheme();
  const [activo, setActivo] = useState(false);
  const [biometriaDisponible, setBiometriaDisponible] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [pin, setPin] = useState('');
  const [confirmarPin, setConfirmarPin] = useState('');

  useFocusEffect(
    useCallback(() => {
      tieneBloqueoActivo().then(setActivo);
      hayBiometriaDisponible().then(setBiometriaDisponible);
    }, [])
  );

  const abrirModalActivar = () => {
    setPin('');
    setConfirmarPin('');
    setModalVisible(true);
  };

 const confirmarActivacion = async () => {
    if (pin.length !== 4) {
      Alert.alert('PIN inválido', 'El PIN debe tener exactamente 4 dígitos.');
      return;
    }
    if (pin !== confirmarPin) {
      Alert.alert('No coincide', 'Los dos PIN ingresados son diferentes.');
      return;
    }
    await activarBloqueo(pin);
    setActivo(true);
    setModalVisible(false);
  };

  const handleToggle = async (valor) => {
    if (valor) {
      abrirModalActivar();
    } else {
      Alert.alert(
        'Desactivar bloqueo',
        '¿Seguro que quieres quitar el bloqueo de la app?',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Desactivar',
            style: 'destructive',
            onPress: async () => {
              await desactivarBloqueo();
              setActivo(false);
            },
          },
        ]
      );
    }
  };

  return (
    <View style={[styles.seccion, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Text style={[styles.seccionLabel, { color: theme.textSecondary }]}>Seguridad</Text>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.seccionTitulo, { color: theme.textPrimary }]}>Bloqueo con PIN</Text>
          <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>
            {activo
              ? biometriaDisponible
                ? 'Activado · biometría disponible'
                : 'Activado'
              : 'Pide un PIN al abrir la app'}
          </Text>
        </View>
        <Switch
          value={activo}
          onValueChange={handleToggle}
          trackColor={{ false: theme.border, true: theme.accent }}
          thumbColor={(activo) ? theme.background : "#ffffff"}
        />
      </View>

      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Feather name="lock" size={18} color={theme.textPrimary} />
              <Text style={[styles.modalTitulo, { color: theme.textPrimary }]}>Crear PIN</Text>
            </View>
            <TextInput
              style={[styles.modalInput, { color: theme.textPrimary, borderColor: theme.border, backgroundColor: theme.background }]}
              placeholder="Nuevo PIN (mín. 4 dígitos)"
              placeholderTextColor={theme.textMuted}
              keyboardType="numeric"
              secureTextEntry
              value={pin}
              onChangeText={setPin}
              maxLength={4}
            />
            <TextInput
              style={[styles.modalInput, { color: theme.textPrimary, borderColor: theme.border, backgroundColor: theme.background }]}
              placeholder="Confirma el PIN"
              placeholderTextColor={theme.textMuted}
              keyboardType="numeric"
              secureTextEntry
              value={confirmarPin}
              onChangeText={setConfirmarPin}
              maxLength={4}
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={[styles.modalBtn, { borderColor: theme.border }]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={{ color: theme.textSecondary, fontWeight: '600' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: theme.accent }]}
                onPress={confirmarActivacion}
              >
                <Text style={{ color: theme.background, fontWeight: '700' }}>Activar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  seccion: { borderRadius: 22, borderWidth: 0, padding: 16, gap: 10 },
  seccionLabel: { fontSize: 12, fontWeight: '700' },
  seccionTitulo: { fontSize: 15, fontWeight: '700' },
  seccionDesc: { fontSize: 13, lineHeight: 18 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 24 },
  modalBox: { borderRadius: 18, borderWidth: 1, padding: 20, gap: 12 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  modalTitulo: { fontSize: 16, fontWeight: '700' },
  modalInput: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 14 },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 6 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
});