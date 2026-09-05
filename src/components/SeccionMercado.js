import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useConexion } from '../hooks/useConexion';
import { obtenerPreciosMercado } from '../services/mercado';

export default function SeccionMercado() {
  const { theme } = useTheme();
  const conectado = useConexion();
  const [precios, setPrecios] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);

  const cargar = useCallback(() => {
    setCargando(true);
    setError(null);
    obtenerPreciosMercado()
      .then(setPrecios)
      .catch((e) => setError(e.message))
      .finally(() => setCargando(false));
  }, []);

  useEffect(() => {
    if (conectado) cargar();
  }, [conectado, cargar]);

  // Sin internet (o todavía sin confirmar): la sección no aparece en
  // absoluto — mostrar un precio viejo como si fuera actual sería peor
  // que no mostrar nada.
  if (!conectado) return null;

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.header}>
        <Feather name="bar-chart-2" size={16} color={theme.textPrimary} />
        <Text style={[styles.titulo, { color: theme.textPrimary }]}>Mercado (referencia)</Text>
        <TouchableOpacity onPress={cargar} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Feather name="refresh-cw" size={14} color={theme.textMuted} />
        </TouchableOpacity>
      </View>

      {cargando && !precios && (
        <ActivityIndicator color={theme.textSecondary} style={{ marginVertical: 12 }} />
      )}

      {error && !precios && (
        <Text style={[styles.aviso, { color: theme.textMuted }]}>No se pudo cargar el mercado ahora mismo.</Text>
      )}

      {precios && precios.map((a) => (
        <View key={a.id} style={styles.fila}>
          <Text style={[styles.simbolo, { color: theme.textPrimary }]}>{a.simbolo}</Text>
          <Text style={[styles.precio, { color: theme.textPrimary }]}>
            US${a.precioUsd.toLocaleString('es-CO', { maximumFractionDigits: 2 })}
          </Text>
          <Text style={[styles.cambio, { color: a.cambio24h >= 0 ? '#2ecc71' : '#e05353' }]}>
            {a.cambio24h >= 0 ? '+' : ''}{a.cambio24h.toFixed(2)}%
          </Text>
        </View>
      ))}

      <Text style={[styles.disclaimer, { color: theme.textMuted }]}>
        Solo informativo, precios en tiempo real de CoinGecko. Esto no es una recomendación de inversión — Cero no está autorizada para dar asesoría financiera.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titulo: { fontSize: 14, fontWeight: '700', flex: 1 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  simbolo: { fontSize: 13, fontWeight: '700', width: 42 },
  precio: { fontSize: 14, fontWeight: '600', flex: 1 },
  cambio: { fontSize: 13, fontWeight: '700' },
  aviso: { fontSize: 12, textAlign: 'center', paddingVertical: 8 },
  disclaimer: { fontSize: 10, lineHeight: 14, marginTop: 4, fontStyle: 'italic' },
});