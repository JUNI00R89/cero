import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList,
  TouchableOpacity, TextInput,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { listar } from '../services/offlineTransacciones';
import TransaccionItem from '../components/TransaccionItem';
import { useTheme } from '../context/ThemeContext';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';

const USUARIO_ID = 1;
const POR_PAGINA = 15;

export default function TodasTransaccionesScreen({ navigation }) {
  const { theme } = useTheme();
  const { esTablet } = useResponsiveLayout();
  const insets = useSafeAreaInsets();

  const [transacciones, setTransacciones] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [pagina, setPagina] = useState(1);

  const cargar = async () => {
    const res = await listar(USUARIO_ID);
    setTransacciones(res.data);
  };

  useFocusEffect(useCallback(() => { cargar(); }, []));

  const filtradas = useMemo(() => {
    if (!busqueda) return transacciones;
    return transacciones.filter((t) =>
      t.descripcion?.toLowerCase().includes(busqueda.toLowerCase()) ||
      t.categoria?.nombre?.toLowerCase().includes(busqueda.toLowerCase())
    );
  }, [transacciones, busqueda]);

  const totalPaginas = Math.max(Math.ceil(filtradas.length / POR_PAGINA), 1);

  const paginaSegura = Math.min(pagina, totalPaginas);
  const inicio = (paginaSegura - 1) * POR_PAGINA;
  const pagina_actual = filtradas.slice(inicio, inicio + POR_PAGINA);

  const eliminarDeLista = (id) => {
    setTransacciones((prev) => prev.filter((t) => t.id !== id));
  };

  const cambiarBusqueda = (texto) => {
    setBusqueda(texto);
    setPagina(1);
  };

  const irAPagina = (p) => {
    if (p < 1 || p > totalPaginas) return;
    setPagina(p);
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 12, borderColor: theme.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Feather name="arrow-left" size={22} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitulo, { color: theme.textPrimary }]}>Todas las transacciones</Text>
        <View style={{ width: 22 }} />
      </View>

      <View style={{ flex: 1, width: '100%', maxWidth: esTablet ? 700 : '100%', alignSelf: 'center' }}>
        <TextInput
          style={[styles.buscador, { backgroundColor: theme.surface, color: theme.textPrimary, borderColor: theme.border }]}
          placeholder="Buscar por descripción o categoría..."
          placeholderTextColor={theme.textSecondary}
          value={busqueda}
          onChangeText={cambiarBusqueda}
        />

        <Text style={[styles.contador, { color: theme.textMuted }]}>
          {filtradas.length} transacciones · página {paginaSegura} de {totalPaginas}
        </Text>

        <FlatList
          data={pagina_actual}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <TransaccionItem transaccion={item} onEliminado={eliminarDeLista} />
          )}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Feather name="inbox" size={32} color={theme.textSecondary} />
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                {busqueda ? 'Sin resultados para esa búsqueda' : 'Aún no hay transacciones'}
              </Text>
            </View>
          }
          contentContainerStyle={{ paddingBottom: 16 }}
        />

        {totalPaginas > 1 && (
          <View style={[styles.paginador, { borderColor: theme.border, paddingBottom: insets.bottom + 12 }]}>
            <TouchableOpacity
              onPress={() => irAPagina(paginaSegura - 1)}
              disabled={paginaSegura === 1}
              style={[styles.pagBtn, { borderColor: theme.border, opacity: paginaSegura === 1 ? 0.4 : 1 }]}
            >
              <Feather name="chevron-left" size={18} color={theme.textPrimary} />
            </TouchableOpacity>

            <View style={styles.pagNumeros}>
              {construirRangoPaginas(paginaSegura, totalPaginas).map((p, idx) =>
                p === '...' ? (
                  <Text key={`dots-${idx}`} style={[styles.pagPunto, { color: theme.textMuted }]}>···</Text>
                ) : (
                  <TouchableOpacity
                    key={p}
                    onPress={() => irAPagina(p)}
                    style={[
                      styles.pagNum,
                      p === paginaSegura && { backgroundColor: theme.accent },
                    ]}
                  >
                    <Text style={{
                      color: p === paginaSegura ? theme.background : theme.textSecondary,
                      fontWeight: p === paginaSegura ? '700' : '500',
                      fontSize: 13,
                    }}>
                      {p}
                    </Text>
                  </TouchableOpacity>
                )
              )}
            </View>

            <TouchableOpacity
              onPress={() => irAPagina(paginaSegura + 1)}
              disabled={paginaSegura === totalPaginas}
              style={[styles.pagBtn, { borderColor: theme.border, opacity: paginaSegura === totalPaginas ? 0.4 : 1 }]}
            >
              <Feather name="chevron-right" size={18} color={theme.textPrimary} />
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

function construirRangoPaginas(actual, total) {
  const rango = [];
  const ventana = 1;

  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || (i >= actual - ventana && i <= actual + ventana)) {
      rango.push(i);
    } else if (rango[rango.length - 1] !== '...') {
      rango.push('...');
    }
  }
  return rango;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1,
  },
  headerTitulo: { fontSize: 17, fontWeight: '700' },

  buscador: {
    marginHorizontal: 16, marginTop: 12,
    padding: 12, borderRadius: 12, borderWidth: 1, fontSize: 14,
  },
  contador: { fontSize: 12, marginHorizontal: 16, marginTop: 10, marginBottom: 4 },

  emptyWrap: { alignItems: 'center', marginTop: 60, gap: 8 },
  emptyText: { fontSize: 14 },

  paginador: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1,
  },
  pagBtn: {
    width: 36, height: 36, borderRadius: 10, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  pagNumeros: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pagNum: {
    width: 30, height: 30, borderRadius: 8,
    alignItems: 'center', justifyContent: 'center',
  },
  pagPunto: { fontSize: 13, marginHorizontal: 2 },
});