import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

async function guardarPermanente(uriTemporal) {
  const nombreArchivo = `qr_pago_${Date.now()}.jpg`;
  const destino = FileSystem.documentDirectory + nombreArchivo;
  await FileSystem.copyAsync({ from: uriTemporal, to: destino });
  return destino;
}

export default function SelectorQr({ uri, onCambiar }) {
  const { theme } = useTheme();

  const elegirOrigen = () => {
    Alert.alert('Tu código QR de pago', 'Elige una opción', [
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
    const resultado = await ImagePicker.launchCameraAsync({ quality: 0.7, allowsEditing: true });
    if (!resultado.canceled) {
      try {
        const uriPermanente = await guardarPermanente(resultado.assets[0].uri);
        onCambiar(uriPermanente);
      } catch (e) {
        Alert.alert('Error', 'No se pudo guardar la imagen.');
        console.log('Error copiando QR:', e.message);
      }
    }
  };

  const elegirGaleria = async () => {
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      Alert.alert('Permiso necesario', 'Activa el permiso de galería para elegir la foto.');
      return;
    }
    const resultado = await ImagePicker.launchImageLibraryAsync({ quality: 0.7, allowsEditing: true });
    if (!resultado.canceled) {
      try {
        const uriPermanente = await guardarPermanente(resultado.assets[0].uri);
        onCambiar(uriPermanente);
      } catch (e) {
        Alert.alert('Error', 'No se pudo guardar la imagen.');
        console.log('Error copiando QR:', e.message);
      }
    }
  };

  return (
    <View style={styles.section}>
      <Text style={[styles.label, { color: theme.textSecondary }]}>Tu código QR (opcional)</Text>
      <Text style={[styles.hint, { color: theme.textMuted }]}>
        Sácalo desde tu app bancaria (Nequi, Daviplata, etc.) y súbelo aquí. Se enviará junto al mensaje de cobro.
      </Text>

      {uri ? (
        <View style={styles.previewWrap}>
          <Image source={{ uri }} style={styles.preview} resizeMode="contain" />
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
          <Feather name="maximize" size={18} color={theme.textSecondary} />
          <Text style={{ color: theme.textSecondary, fontSize: 13, fontWeight: '600' }}>
            Subir mi código QR
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  label: { fontSize: 12, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase' },
  hint: { fontSize: 12, lineHeight: 16, marginBottom: 2 },
  boton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1, borderRadius: 14, paddingVertical: 16,
  },
  previewWrap: { gap: 8, alignItems: 'center' },
  preview: { width: 180, height: 180, borderRadius: 14, backgroundColor: '#fff' },
  previewBtns: { flexDirection: 'row', gap: 8 },
  miniBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12,
  },
});