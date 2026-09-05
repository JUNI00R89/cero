import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

export default function SelectorRecibo({ uri, onCambiar }) {
  const { theme } = useTheme();

  const elegirOrigen = () => {
    Alert.alert('Foto del recibo', 'Elige una opción', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Tomar foto', onPress: tomarFoto },
      { text: 'Elegir de galería', onPress: elegirGaleria },
    ]);
  };

  const tomarFoto = async () => {
    const permiso = await ImagePicker.requestCameraPermissionsAsync();
    if (!permiso.granted) {
      Alert.alert('Permiso necesario', 'Activa el permiso de cámara para tomar la foto.');
      return;
    }
    const resultado = await ImagePicker.launchCameraAsync({ quality: 0.5, allowsEditing: true });
    if (!resultado.canceled) onCambiar(resultado.assets[0].uri);
  };

  const elegirGaleria = async () => {
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      Alert.alert('Permiso necesario', 'Activa el permiso de galería para elegir la foto.');
      return;
    }
    const resultado = await ImagePicker.launchImageLibraryAsync({ quality: 0.5, allowsEditing: true });
    if (!resultado.canceled) onCambiar(resultado.assets[0].uri);
  };

  return (
    <View style={styles.section}>
      <Text style={[styles.label, { color: theme.textSecondary }]}>Recibo (opcional)</Text>

      {uri ? (
        <View style={styles.previewWrap}>
          <Image source={{ uri }} style={styles.preview} />
          <View style={styles.previewBtns}>
            <TouchableOpacity
              style={[styles.miniBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
              onPress={elegirOrigen}
            >
              <Feather name="refresh-cw" size={14} color={theme.textPrimary} />
              <Text style={{ color: theme.textPrimary, fontSize: 12, fontWeight: '600' }}>Cambiar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.miniBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
              onPress={() => onCambiar(null)}
            >
              <Feather name="trash-2" size={14} color={theme.textPrimary} />
              <Text style={{ color: theme.textPrimary, fontSize: 12, fontWeight: '600' }}>Quitar</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity
          style={[styles.boton, { backgroundColor: theme.surface, borderColor: theme.border }]}
          onPress={elegirOrigen}
          activeOpacity={0.8}
        >
          <Feather name="camera" size={18} color={theme.textSecondary} />
          <Text style={{ color: theme.textSecondary, fontSize: 13, fontWeight: '600' }}>
            Agregar foto del recibo
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  label: { fontSize: 12, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase' },
  boton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1, borderRadius: 14, paddingVertical: 16,
  },
  previewWrap: { gap: 8 },
  preview: { width: '100%', height: 160, borderRadius: 14 },
  previewBtns: { flexDirection: 'row', gap: 8 },
  miniBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12,
  },
});