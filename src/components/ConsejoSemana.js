import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { obtenerConsejos } from '../services/recomendaciones';

const COLOR_TONO = { alerta: '#FF9500', bien: '#34C759' };

// Tarjeta de Inicio con un consejo a la vez, calculado con tus datos
// (ver recomendaciones.js). "Otro consejo" pasa al siguiente de la lista.
export default function ConsejoSemana({ transacciones, onIrMetas }) {
  const { theme } = useTheme();
  const [consejos, setConsejos] = useState([]);
  const [indice, setIndice] = useState(0);

  useFocusEffect(
    useCallback(() => {
      obtenerConsejos(transacciones)
        .then((lista) => { setConsejos(lista); setIndice(0); })
        .catch((e) => console.log('No se pudieron calcular los consejos:', e.message));
    }, [transacciones])
  );

  if (consejos.length === 0) return null;

  const consejo = consejos[indice % consejos.length];
  const colorIcono = COLOR_TONO[consejo.tono] || theme.accent;

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.header}>
        <Feather name="message-circle" size={16} color={theme.textPrimary} />
        <Text style={[styles.etiqueta, { color: theme.textPrimary }]}>Consejo de la semana</Text>
        {consejos.length > 1 && (
          <Text style={[styles.contador, { color: theme.textMuted }]}>
            {(indice % consejos.length) + 1}/{consejos.length}
          </Text>
        )}
      </View>

      <View style={styles.cuerpo}>
        <Feather name={consejo.icono} size={18} color={colorIcono} style={{ marginTop: 1 }} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[styles.titulo, { color: theme.textPrimary }]}>{consejo.titulo}</Text>
          <Text style={[styles.texto, { color: theme.textSecondary }]}>{consejo.texto}</Text>
        </View>
      </View>

      <View style={styles.acciones}>
        {consejo.accion?.tipo === 'irMetas' && onIrMetas && (
          <TouchableOpacity onPress={onIrMetas} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={[styles.accion, { color: theme.accent }]}>{consejo.accion.texto}</Text>
          </TouchableOpacity>
        )}
        {consejos.length > 1 && (
          <TouchableOpacity
            onPress={() => setIndice((i) => i + 1)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{ marginLeft: 'auto' }}
          >
            <Text style={[styles.accion, { color: theme.textSecondary }]}>Otro consejo ›</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 16, marginHorizontal: 16, marginTop: 12, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  etiqueta: { fontSize: 13, fontWeight: '700', flex: 1 },
  contador: { fontSize: 11, fontWeight: '600' },
  cuerpo: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  titulo: { fontSize: 14, fontWeight: '700' },
  texto: { fontSize: 12, lineHeight: 17 },
  acciones: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  accion: { fontSize: 12, fontWeight: '700' },
});
