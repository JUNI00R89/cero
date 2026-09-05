import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { verificarPin, hayBiometriaDisponible, autenticarConBiometria } from '../services/bloqueo';

export default function BloqueoScreen({ onDesbloqueado }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [biometriaDisponible, setBiometriaDisponible] = useState(false);

  useEffect(() => {
    hayBiometriaDisponible().then((disponible) => {
      setBiometriaDisponible(disponible);
      if (disponible) intentarBiometria();
    });
  }, []);

  const intentarBiometria = useCallback(async () => {
    const exito = await autenticarConBiometria();
    if (exito) onDesbloqueado();
  }, [onDesbloqueado]);

  const presionarNumero = (num) => {
    if (pin.length >= 4) return;
    const nuevoPin = pin + num;
    setPin(nuevoPin);
    setError(false);

    if (nuevoPin.length === 4) {
      verificarPin(nuevoPin).then((correcto) => {
        if (correcto) {
          onDesbloqueado();
        } else {
          setError(true);
          setTimeout(() => setPin(''), 400);
        }
      });
    }
  };

  const borrar = () => setPin((p) => p.slice(0, -1));

  return (
    <View style={[styles.root, { backgroundColor: theme.background, paddingTop: insets.top + 60 }]}>
      <Feather name="lock" size={32} color={theme.textPrimary} />
      <Text style={[styles.titulo, { color: theme.textPrimary }]}>Ingresa tu PIN</Text>

      <View style={styles.puntos}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={[
              styles.punto,
              { borderColor: error ? theme.textPrimary : theme.border },
              i < pin.length && { backgroundColor: theme.textPrimary },
            ]}
          />
        ))}
      </View>

      <View style={styles.teclado}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <TouchableOpacity key={n} style={styles.tecla} onPress={() => presionarNumero(String(n))}>
            <Text style={[styles.teclaTexto, { color: theme.textPrimary }]}>{n}</Text>
          </TouchableOpacity>
        ))}
        {biometriaDisponible ? (
          <TouchableOpacity style={styles.tecla} onPress={intentarBiometria}>
            <Feather name="unlock" size={22} color={theme.textPrimary} />
          </TouchableOpacity>
        ) : <View style={styles.tecla} />}
        <TouchableOpacity style={styles.tecla} onPress={() => presionarNumero('0')}>
          <Text style={[styles.teclaTexto, { color: theme.textPrimary }]}>0</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tecla} onPress={borrar}>
          <Feather name="delete" size={20} color={theme.textPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', gap: 12 },
  titulo: { fontSize: 18, fontWeight: '700', marginBottom: 8 },
  puntos: { flexDirection: 'row', gap: 16, marginBottom: 40 },
  punto: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5 },
  teclado: { flexDirection: 'row', flexWrap: 'wrap', width: 260, justifyContent: 'center', gap: 14 },
  tecla: { width: 70, height: 70, borderRadius: 35, alignItems: 'center', justifyContent: 'center' },
  teclaTexto: { fontSize: 26, fontWeight: '600' },
});