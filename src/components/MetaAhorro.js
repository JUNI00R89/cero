import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, TextInput, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { obtenerMeta, guardarMeta, registrarAporte, eliminarMeta } from '../services/metas';
import { calcularAporteRecomendado } from '../services/metasCalculo';




export default function MetaAhorro() {
  const { theme } = useTheme();
  const [meta, setMeta] = useState(null);
  const [modalCrear, setModalCrear] = useState(false);
  const [modalAporte, setModalAporte] = useState(false);

  const [nombre, setNombre] = useState('');
  const [montoObjetivo, setMontoObjetivo] = useState('');
  const [fechaLimite, setFechaLimite] = useState('');
  const [aporte, setAporte] = useState('');

  useFocusEffect(
    useCallback(() => {
      obtenerMeta().then(setMeta);
    }, [])
  );

  const crearMeta = async () => {
    const numero = parseFloat(montoObjetivo);
    if (!nombre.trim() || !numero || numero <= 0 || !fechaLimite) {
      Alert.alert('Campos incompletos', 'Completa nombre, un monto objetivo válido y fecha límite (AAAA-MM-DD).');
      return;
    }
    const nueva = await guardarMeta({
      nombre: nombre.trim(),
      montoObjetivo: numero,
      fechaLimite,
    });
    setMeta(nueva);
    setNombre(''); setMontoObjetivo(''); setFechaLimite('');
    setModalCrear(false);
  };

  const agregarAporte = async () => {
    const numero = parseFloat(aporte);
    if (isNaN(numero) || numero <= 0) return;
    const actualizada = await registrarAporte(numero);
    setMeta(actualizada);
    setAporte('');
    setModalAporte(false);
  };

  const borrarMeta = () => {
    Alert.alert('Eliminar meta', '¿Seguro que quieres borrar esta meta de ahorro?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive',
        onPress: async () => { await eliminarMeta(); setMeta(null); },
      },
    ]);
  };

  if (!meta) {
    return (
      <>
        <TouchableOpacity
          style={[styles.crearBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
          onPress={() => setModalCrear(true)}
          activeOpacity={0.8}
        >
          <Feather name="flag" size={18} color={theme.textPrimary} />
          <Text style={[styles.crearTexto, { color: theme.textPrimary }]}>Crear meta de ahorro</Text>
        </TouchableOpacity>

        <Modal visible={modalCrear} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={[styles.modalBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={[styles.modalTitulo, { color: theme.textPrimary }]}>Nueva meta de ahorro</Text>
              <TextInput
                style={[styles.modalInput, { color: theme.textPrimary, borderColor: theme.border, backgroundColor: theme.background }]}
                placeholder="Nombre (ej: Viaje, Emergencias)"
                placeholderTextColor={theme.textMuted}
                value={nombre}
                onChangeText={setNombre}
              />
              <TextInput
                style={[styles.modalInput, { color: theme.textPrimary, borderColor: theme.border, backgroundColor: theme.background }]}
                placeholder="Monto objetivo"
                placeholderTextColor={theme.textMuted}
                keyboardType="numeric"
                value={montoObjetivo}
                onChangeText={setMontoObjetivo}
              />
              <TextInput
                style={[styles.modalInput, { color: theme.textPrimary, borderColor: theme.border, backgroundColor: theme.background }]}
                placeholder="Fecha límite (AAAA-MM-DD)"
                placeholderTextColor={theme.textMuted}
                value={fechaLimite}
                onChangeText={setFechaLimite}
              />
              <View style={styles.modalBtns}>
                <TouchableOpacity style={[styles.modalBtn, { borderColor: theme.border }]} onPress={() => setModalCrear(false)}>
                  <Text style={{ color: theme.textSecondary, fontWeight: '600' }}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalBtn, { backgroundColor: theme.accent }]} onPress={crearMeta}>
                  <Text style={{ color: theme.background, fontWeight: '700' }}>Crear</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </>
    );
  }

  const { ahorrado, restante, pct, diasRestantes, aporteSemanal: porSemana } = calcularAporteRecomendado(meta);
  return (
    <View style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Feather name="flag" size={16} color={theme.textPrimary} />
          <Text style={[styles.titulo, { color: theme.textPrimary }]}>{meta.nombre}</Text>
        </View>
        <TouchableOpacity onPress={borrarMeta} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Feather name="trash-2" size={16} color={theme.textMuted} />
        </TouchableOpacity>
      </View>

      <Text style={[styles.monto, { color: theme.textPrimary }]}>
        ${ahorrado.toLocaleString('es-CO')}{' '}
        <Text style={{ color: theme.textMuted, fontSize: 14, fontWeight: '500' }}>
          de ${meta.montoObjetivo.toLocaleString('es-CO')}
        </Text>
      </Text>

      <View style={[styles.barraFondo, { backgroundColor: theme.border }]}>
        <View style={[styles.barraFill, { width: `${pct}%`, backgroundColor: theme.accent }]} />
      </View>

      {restante > 0 ? (
        <Text style={[styles.detalle, { color: theme.textSecondary }]}>
          Ahorra ${Math.ceil(porSemana).toLocaleString('es-CO')} por semana para llegar a tiempo ({diasRestantes} días restantes)
        </Text>
      ) : (
        <Text style={[styles.detalle, { color: theme.textSecondary }]}>¡Meta cumplida! 🎉</Text>
      )}

      <TouchableOpacity
        style={[styles.aporteBtn, { backgroundColor: theme.accent }]}
        onPress={() => setModalAporte(true)}
        activeOpacity={0.85}
      >
        <Text style={[styles.aporteBtnTexto, { color: theme.background }]}>＋ Registrar aporte</Text>
      </TouchableOpacity>

      <Modal visible={modalAporte} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.modalTitulo, { color: theme.textPrimary }]}>Registrar aporte</Text>
            <TextInput
              style={[styles.modalInput, { color: theme.textPrimary, borderColor: theme.border, backgroundColor: theme.background }]}
              keyboardType="numeric"
              placeholder="Monto"
              placeholderTextColor={theme.textMuted}
              value={aporte}
              onChangeText={setAporte}
              autoFocus
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={[styles.modalBtn, { borderColor: theme.border }]} onPress={() => setModalAporte(false)}>
                <Text style={{ color: theme.textSecondary, fontWeight: '600' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: theme.accent }]} onPress={agregarAporte}>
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
  container: { borderRadius: 16, borderWidth: 1, padding: 16, marginHorizontal: 16, marginTop: 12, gap: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  titulo: { fontSize: 14, fontWeight: '700' },
  monto: { fontSize: 22, fontWeight: '800' },
  barraFondo: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barraFill: { height: 8, borderRadius: 4 },
  detalle: { fontSize: 12 },
  aporteBtn: { paddingVertical: 12, borderRadius: 12, alignItems: 'center', marginTop: 4 },
  aporteBtnTexto: { fontWeight: '700', fontSize: 14 },

  crearBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: 14, borderWidth: 1, padding: 14,
    marginHorizontal: 16, marginTop: 12, borderStyle: 'dashed',
  },
  crearTexto: { fontSize: 14, fontWeight: '600' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 24 },
  modalBox: { borderRadius: 18, borderWidth: 1, padding: 20, gap: 12 },
  modalTitulo: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  modalInput: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 14 },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 6 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
});