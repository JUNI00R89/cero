import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { obtenerDatosPago, guardarDatosPago } from '../services/datosPago';
import SelectorQr from './SelectorQr';

export default function ConfigDatosPago() {
  const { theme } = useTheme();
  const [nombre, setNombre] = useState('');
  const [metodo, setMetodo] = useState('');
  const [numero, setNumero] = useState('');
  const [linkQr, setLinkQr] = useState('');
  const [guardado, setGuardado] = useState(false);
  const [qrUri, setQrUri] = useState(null);
  const [cargado, setCargado] = useState(false);

  useEffect(() => {
    obtenerDatosPago().then((d) => {
      setNombre(d.nombre);
      setMetodo(d.metodo);
      setNumero(d.numero);
      setLinkQr(d.linkQr);
      setQrUri(d.qrUri || null);
      setCargado(true);
    });
  }, []);

  const guardar = async () => {
    await guardarDatosPago({ nombre, metodo, numero, linkQr, qrUri });
    setGuardado(true);
    setTimeout(() => setGuardado(false), 2000);
  };

  // El QR se guarda de inmediato al elegirlo/quitarlo, sin esperar
  // a que el usuario toque "Guardar datos" — así no se pierde si
  // sale de la pantalla justo después de tomar la foto.
  const cambiarQr = async (nuevaUri) => {
    setQrUri(nuevaUri);
    if (!cargado) return;
    await guardarDatosPago({ nombre, metodo, numero, linkQr, qrUri: nuevaUri });
  };

  return (
    <View style={[styles.seccion, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Text style={[styles.seccionLabel, { color: theme.textSecondary }]}>DATOS PARA COBRAR</Text>
      <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>
        Se incluyen al enviar un recordatorio de pago
      </Text>

      <TextInput
        style={[styles.input, { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary }]}
        placeholder="Tu nombre"
        placeholderTextColor={theme.textMuted}
        value={nombre}
        onChangeText={setNombre}
      />
      <TextInput
        style={[styles.input, { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary }]}
        placeholder="Método (Nequi, Daviplata, Bancolombia...)"
        placeholderTextColor={theme.textMuted}
        value={metodo}
        onChangeText={setMetodo}
      />
      <TextInput
        style={[styles.input, { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary }]}
        placeholder="Número de cuenta o celular"
        placeholderTextColor={theme.textMuted}
        keyboardType="numeric"
        value={numero}
        onChangeText={setNumero}
      />
      <TextInput
        style={[styles.input, { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary }]}
        placeholder="Link de pago (opcional, genera QR)"
        placeholderTextColor={theme.textMuted}
        value={linkQr}
        onChangeText={setLinkQr}
      />

      <SelectorQr uri={qrUri} onCambiar={cambiarQr} />

      <TouchableOpacity
        style={[styles.btn, { backgroundColor: guardado ? theme.surfaceHover : theme.accent }]}
        onPress={guardar}
      >
        <Feather name={guardado ? 'check' : 'save'} size={16} color={guardado ? theme.textPrimary : theme.background} />
        <Text style={{ color: guardado ? theme.textPrimary : theme.background, fontWeight: '700' }}>
          {guardado ? 'Guardado' : 'Guardar datos'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  seccion: { borderRadius: 18, borderWidth: 1, padding: 18, gap: 10 },
  seccionLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },
  seccionDesc: { fontSize: 13, marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 14 },
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 12, borderRadius: 12, marginTop: 4,
  },
});