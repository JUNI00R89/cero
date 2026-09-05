import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { obtenerDeudas } from '../services/deudas';

export default function DeudasResumen() {
  const { theme } = useTheme();
  const navigation = useNavigation();
  const [meDeben, setMeDeben] = useState(0);
  const [yoDebo, setYoDebo] = useState(0);

  const cargar = async () => {
    const lista = await obtenerDeudas();
    const pendientes = lista.filter((d) => !d.pagado);
    const totalMeDeben = pendientes
      .filter((d) => d.tipo === 'ME_DEBEN')
      .reduce((acc, d) => acc + Number(d.monto), 0);
    const totalYoDebo = pendientes
      .filter((d) => d.tipo === 'YO_DEBO')
      .reduce((acc, d) => acc + Number(d.monto), 0);
    setMeDeben(totalMeDeben);
    setYoDebo(totalYoDebo);
  };

  useFocusEffect(useCallback(() => { cargar(); }, []));

//   if (meDeben === 0 && yoDebo === 0) return null;

  return (
    <TouchableOpacity
      style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.border }]}
      onPress={() => navigation.navigate('Deudas')}
      activeOpacity={0.7}
    >
      <View style={styles.header}>
        <Feather name="users" size={16} color={theme.textPrimary} />
        <Text style={[styles.titulo, { color: theme.textPrimary }]}>Préstamos</Text>
        <Feather name="chevron-right" size={16} color={theme.textMuted} style={{ marginLeft: 'auto' }} />
      </View>

      <View style={styles.filas}>
        <View style={styles.fila}>
          <Feather name="arrow-down-left" size={14} color={theme.textSecondary} />
          <Text style={[styles.filaLabel, { color: theme.textSecondary }]}>Te deben</Text>
          <Text style={[styles.filaMonto, { color: theme.textPrimary }]}>
            ${meDeben.toLocaleString('es-CO')}
          </Text>
        </View>
        <View style={styles.fila}>
          <Feather name="arrow-up-right" size={14} color={theme.textSecondary} />
          <Text style={[styles.filaLabel, { color: theme.textSecondary }]}>Debes</Text>
          <Text style={[styles.filaMonto, { color: theme.textPrimary }]}>
            ${yoDebo.toLocaleString('es-CO')}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 16, borderWidth: 1, padding: 14, marginHorizontal: 16, marginTop: 12, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titulo: { fontSize: 14, fontWeight: '700' },
  filas: { flexDirection: 'row', gap: 20 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  filaLabel: { fontSize: 12 },
  filaMonto: { fontSize: 14, fontWeight: '700' },
});