import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  Modal, ScrollView, Alert,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { crearCategoria, ICONOS_DISPONIBLES } from '../services/categorias';

export default function ModalNuevaCategoria({ visible, onClose, onCreada }) {
  const { theme } = useTheme();
  const [nombre, setNombre] = useState('');
  const [iconoElegido, setIconoElegido] = useState(ICONOS_DISPONIBLES[0]);

  const cerrar = () => {
    setNombre('');
    setIconoElegido(ICONOS_DISPONIBLES[0]);
    onClose();
  };

  const guardar = async () => {
    if (!nombre.trim()) {
      Alert.alert('Falta el nombre', 'Escribe un nombre para la categoría.');
      return;
    }
    const nueva = await crearCategoria(nombre, iconoElegido);
    onCreada(nueva);
    cerrar();
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.overlayTouch} activeOpacity={1} onPress={cerrar} />
        <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={[styles.handle, { backgroundColor: theme.border }]} />
          <Text style={[styles.titulo, { color: theme.textPrimary }]}>Nueva categoría</Text>

          <Text style={[styles.label, { color: theme.textSecondary }]}>Nombre</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary }]}
            placeholder="Ej: Mascotas, Suscripciones…"
            placeholderTextColor={theme.textMuted}
            value={nombre}
            onChangeText={setNombre}
          />

          <Text style={[styles.label, { color: theme.textSecondary }]}>Ícono</Text>
          <ScrollView contentContainerStyle={styles.iconGrid}>
            {ICONOS_DISPONIBLES.map((icono) => {
              const activo = iconoElegido === icono;
              return (
                <TouchableOpacity
                  key={icono}
                  style={[
                    styles.iconChip,
                    { backgroundColor: theme.background, borderColor: theme.border },
                    activo && { backgroundColor: theme.accentFade, borderColor: theme.accent },
                  ]}
                  onPress={() => setIconoElegido(icono)}
                >
                  <Feather name={icono} size={20} color={activo ? theme.accent : theme.textSecondary} />
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.btns}>
            <TouchableOpacity style={[styles.btnCancelar, { borderColor: theme.border }]} onPress={cerrar}>
              <Text style={{ color: theme.textSecondary, fontWeight: '600' }}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.btnGuardar, { backgroundColor: theme.accent }]} onPress={guardar}>
              <Text style={{ color: theme.background, fontWeight: '700' }}>Crear</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  overlayTouch: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, padding: 20, paddingBottom: 34, maxHeight: '75%' },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  titulo: { fontSize: 17, fontWeight: '800', marginBottom: 16 },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8, marginTop: 4 },
  input: { borderWidth: 1, borderRadius: 12, padding: 13, fontSize: 15, marginBottom: 4 },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 4 },
  iconChip: { width: 46, height: 46, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  btns: { flexDirection: 'row', gap: 10, marginTop: 16 },
  btnCancelar: { flex: 1, paddingVertical: 14, borderRadius: 14, borderWidth: 1, alignItems: 'center' },
  btnGuardar: { flex: 2, paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
});