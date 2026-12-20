import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  View, FlatList, Text, StyleSheet,
  TouchableOpacity, TextInput, ScrollView,
  Pressable, Animated,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { listar } from '../services/offlineTransacciones';
import { obtenerRecordatorios } from '../services/recordatorios';
import TransaccionItem from '../components/TransaccionItem';
import GraficoGastos from '../components/GraficoGastos';
import ResumenSemanal from '../components/ResumenSemanal';
import PresupuestosResumen from '../components/PresupuestosResumen';
import GastoHormiga from '../components/GastoHormiga';
import { useTheme } from '../context/ThemeContext';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { escalarFuente } from '../utils/responsive';
import CuentasResumen from '../components/CuentasResumen';
import EntradaRapida from '../components/EntradaRapida';
import { convertir, obtenerTasas, obtenerSimbolo } from '../services/tasasCambio';
import DeudasResumen from '../components/DeudasResumen';
import AnimatedNumber from '../components/AnimatedNumber';
import PressableScale from '../components/PressableScale';
import { fechaLocalHoy } from '../utils/fechas';
import { tomarPagoPendiente } from '../services/notificacionesPago';
import CuantoPuedoGastar from '../components/CuantoPuedoGastar';
import ConsejoSemana from '../components/ConsejoSemana';



const USUARIO_ID = 1;
const MESES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

function fechaBonitaHoy() {
  const d = new Date();
  return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES_CORTO[d.getMonth()]}`;
}

export default function HomeScreen({ navigation }) {
  const { theme, modo, moneda, nombreUsuario } = useTheme();
  const { esTablet } = useResponsiveLayout();
  const insets = useSafeAreaInsets();
  const escalaFab = useRef(new Animated.Value(1)).current;
  const [transacciones, setTransacciones] = useState([]);
  const [total, setTotal] = useState(0);
  const [gastos, setGastos] = useState(0);
  const [ingresos, setIngresos] = useState(0);
  const [proximos, setProximos] = useState([]);
  const [gastadoHoy, setGastadoHoy] = useState(0);
  const [tasas, setTasas] = useState(null);

  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('TODOS');
  const [filtroCategoria, setFiltroCategoria] = useState(null);

  useEffect(() => {
    obtenerTasas().then(setTasas);
  }, []);

  const presionarFab = () => {
    Animated.sequence([
      Animated.timing(escalaFab, { toValue: 0.94, duration: 80, useNativeDriver: true }),
      Animated.spring(escalaFab, { toValue: 1, useNativeDriver: true }),
    ]).start();
  };

  const cargarDatos = async () => {
    try {
      const res = await listar(USUARIO_ID);
      const data = res.data;
      setTransacciones(data);
      let g = 0, i = 0;
      data.forEach((t) => {
        if (t.tipo === 'GASTO') g += Number(t.monto);
        else i += Number(t.monto);
      });
      setGastos(g); setIngresos(i); setTotal(i - g);

      const hoyStr = fechaLocalHoy();
      const hoyTotal = data
        .filter((t) => t.tipo === 'GASTO' && t.fecha === hoyStr)
        .reduce((acc, t) => acc + Number(t.monto), 0);
      setGastadoHoy(hoyTotal);
    } catch (error) {
      console.log('Error transacciones:', error.message);
    }

    try {
      const recs = await obtenerRecordatorios();
      const hoy = new Date();
      hoy.setHours(0, 0, 0, 0);
      const limite = new Date(hoy);
      limite.setDate(limite.getDate() + 7);
      const prox = recs
        .filter(r => {
          const d = new Date(r.fecha + 'T00:00:00');
          return !r.pagado && d >= hoy && d <= limite;
        })
        .sort((a, b) => a.fecha.localeCompare(b.fecha))
        .slice(0, 3);
      setProximos(prox);
    } catch (e) {
      console.log('Error recordatorios:', e.message);
    }
  };

  useFocusEffect(useCallback(() => { cargarDatos(); }, []));

  // Si el detector de pagos guardó un pago pendiente de confirmar (ver
  // notificacionesPago.js), lo tomamos aquí y llevamos al usuario al
  // formulario normal de agregar transacción, ya prellenado, para que
  // confirme o edite antes de que quede guardado. Nunca se guarda solo.
  useFocusEffect(useCallback(() => {
    tomarPagoPendiente().then((pago) => {
      if (pago) {
        navigation.navigate('AgregarTransaccion', { prellenado: pago });
      }
    });
  }, []));

  const categoriasDisponibles = useMemo(() => {
    const set = new Set(transacciones.map((t) => t.categoria?.nombre).filter(Boolean));
    return Array.from(set);
  }, [transacciones]);

  const transaccionesFiltradas = useMemo(() => {
    return transacciones.filter((t) => {
      if (filtroTipo !== 'TODOS' && t.tipo !== filtroTipo) return false;
      if (filtroCategoria && t.categoria?.nombre !== filtroCategoria) return false;
      if (busqueda && !t.descripcion?.toLowerCase().includes(busqueda.toLowerCase())) return false;
      return true;
    });
  }, [transacciones, filtroTipo, filtroCategoria, busqueda]);

  const eliminarDeLista = (id) => {
    setTransacciones((prev) => prev.filter((t) => t.id !== id));
  };

  const signo = total >= 0 ? '+' : '';

  // Formateadores para AnimatedNumber (reciben el valor ya interpolado en cada frame)
  const formatearSaldo = (n) => {
    if (tasas && moneda !== 'COP') {
      const convertido = convertir(n, 'COP', moneda, tasas);
      return `${convertido >= 0 ? '+' : '−'}${obtenerSimbolo(moneda)}${Math.abs(convertido).toLocaleString('es-CO', { minimumFractionDigits: 2 })}`;
    }
    return `${n >= 0 ? '+' : '−'}$${Math.abs(n).toLocaleString('es-CO', { minimumFractionDigits: 2 })}`;
  };

  const formatearIngresos = (n) => {
    if (tasas && moneda !== 'COP') {
      return `+${obtenerSimbolo(moneda)}${convertir(n, 'COP', moneda, tasas).toLocaleString('es-CO')}`;
    }
    return `+$${n.toLocaleString('es-CO')}`;
  };

  const formatearGastos = (n) => {
    if (tasas && moneda !== 'COP') {
      return `−${obtenerSimbolo(moneda)}${convertir(n, 'COP', moneda, tasas).toLocaleString('es-CO')}`;
    }
    return `−$${n.toLocaleString('es-CO')}`;
  };

  const formatearGastadoHoy = (n) => `$${n.toLocaleString('es-CO')}`;

  const listaHeader = (
    <>
      <CuantoPuedoGastar transacciones={transacciones} />
      <ConsejoSemana transacciones={transacciones} onIrMetas={() => navigation.navigate('Metas')} />

      {proximos.length > 0 && (
        <View style={styles.proxSection}>
          <View style={styles.proxHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Feather name="calendar" size={16} color={theme.textPrimary} />
              <Text style={[styles.proxTitulo, { color: theme.textPrimary }]}>Próximos pagos</Text>
            </View>
            <TouchableOpacity onPress={() => navigation.navigate('Calendario')}>
              <Text style={[styles.proxVerTodo, { color: theme.accent }]}>Ver todos</Text>
            </TouchableOpacity>
          </View>
          {proximos.map(rec => {
            const d = new Date(rec.fecha + 'T00:00:00');
            const hoyMs = new Date().setHours(0, 0, 0, 0);
            const diasFaltan = Math.round((d - hoyMs) / 86400000);
            return (
              <View key={rec.id} style={[styles.proxCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <View style={[styles.proxFechaBox, { backgroundColor: theme.accentFade }]}>
                  <Text style={[styles.proxDia, { color: theme.accent }]}>{d.getDate()}</Text>
                  <Text style={[styles.proxMes, { color: theme.accent }]}>{MESES_CORTO[d.getMonth()]}</Text>
                </View>
                <View style={styles.proxInfo}>
                  <Text style={[styles.proxDesc, { color: theme.textPrimary }]} numberOfLines={1}>{rec.descripcion}</Text>
                  <Text style={[styles.proxDias, { color: theme.textSecondary }]}>
                    {diasFaltan === 0 ? '¡Hoy!' : diasFaltan === 1 ? 'Mañana' : `En ${diasFaltan} días`}
                  </Text>
                </View>
                <Text style={[styles.proxMonto, { color: theme.textPrimary }]}>
                  ${Number(rec.monto).toLocaleString('es-CO')}
                </Text>
              </View>
            );
          })}
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
        </View>
      )}

      <View style={[styles.hoyCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={[styles.hoyIcono, { backgroundColor: theme.surfaceHover }]}>
          <Feather name="sun" size={18} color={theme.textPrimary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.hoyLabel, { color: theme.textSecondary }]}>Gastado hoy</Text>
          <AnimatedNumber
            value={gastadoHoy}
            formatear={formatearGastadoHoy}
            style={[styles.hoyMonto, { color: theme.textPrimary }]}
          />
        </View>
      </View>

      <CuentasResumen transacciones={transacciones} />
      <DeudasResumen />
      <ResumenSemanal transacciones={transacciones} />
      <PresupuestosResumen transacciones={transacciones} />
      <EntradaRapida onGuardado={cargarDatos} />
      <GastoHormiga transacciones={transacciones} />
      <GraficoGastos transacciones={transacciones} />

      <TextInput
        style={[styles.buscador, { backgroundColor: theme.surface, color: theme.textPrimary, borderColor: theme.border }]}
        placeholder="Buscar transacción..."
        placeholderTextColor={theme.textSecondary}
        value={busqueda}
        onChangeText={setBusqueda}
      />

      <View style={styles.filtrosRow}>
        {['TODOS', 'GASTO', 'INGRESO'].map((opcion) => (
          <TouchableOpacity
            key={opcion}
            onPress={() => setFiltroTipo(opcion)}
            style={[
              styles.chip,
              { borderColor: theme.border },
              filtroTipo === opcion && { backgroundColor: theme.accent },
            ]}
          >
            <Text style={{ color: filtroTipo === opcion ? theme.background : theme.textPrimary, fontSize: escalarFuente(13) }}>
              {opcion === 'TODOS' ? 'Todos' : opcion === 'GASTO' ? 'Gastos' : 'Ingresos'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {categoriasDisponibles.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filtrosRow}>
          <TouchableOpacity
            onPress={() => setFiltroCategoria(null)}
            style={[styles.chip, { borderColor: theme.border }, !filtroCategoria && { backgroundColor: theme.accent }]}
          >
            <Text style={{ color: !filtroCategoria ? theme.background : theme.textPrimary, fontSize: escalarFuente(13) }}>Todas</Text>
          </TouchableOpacity>
          {categoriasDisponibles.map((cat) => (
            <TouchableOpacity
              key={cat}
              onPress={() => setFiltroCategoria(cat)}
              style={[styles.chip, { borderColor: theme.border }, filtroCategoria === cat && { backgroundColor: theme.accent }]}
            >
              <Text style={{ color: filtroCategoria === cat ? theme.background : theme.textPrimary, fontSize: escalarFuente(13) }}>
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {transacciones.length > 0 && (
        <PressableScale
          style={styles.listHeader}
          onPress={() => navigation.navigate('TodasTransacciones')}
          escalaMin={0.98}
        >
          <Text style={[styles.listTitle, { color: theme.textPrimary }]}>Movimientos</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={[styles.listCount, { color: theme.textMuted }]}>
              {transaccionesFiltradas.length} de {transacciones.length}
            </Text>
            <Feather name="chevron-right" size={14} color={theme.textMuted} />
          </View>
        </PressableScale>
      )}
    </>
  );

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <View style={{ flex: 1, width: '100%', maxWidth: esTablet ? 700 : '100%', alignSelf: 'center' }}>
        <StatusBar style={modo === 'dark' ? 'light' : 'dark'} />

        <View style={[
          styles.hero,
          { backgroundColor: theme.surface, borderColor: theme.border, paddingTop: insets.top + 8 },
        ]}>
          <View style={styles.topBar}>
            <View>
              <Text style={[styles.appName, { color: theme.textSecondary }]}>
                {nombreUsuario ? `HOLA, ${nombreUsuario.toUpperCase()}` : 'WALLET'}
              </Text>
              <Text style={[styles.fechaHoy, { color: theme.textMuted }]}>{fechaBonitaHoy()}</Text>
            </View>
            <PressableScale
              style={[styles.configBtn, { backgroundColor: theme.border }]}
              onPress={() => navigation.navigate('Configuracion')}
              escalaMin={0.9}
            >
              <Feather name="settings" size={18} color={theme.textPrimary} />
            </PressableScale>
          </View>
          <Text style={[styles.saldoLabel, { color: theme.textSecondary }]}>Balance total</Text>
          <AnimatedNumber
            value={total}
            formatear={formatearSaldo}
            style={[styles.saldo, { color: theme.accent }]}
          />
          <View style={styles.stats}>
            <View style={[styles.statCard, { backgroundColor: theme.background, borderColor: theme.border }]}>
              <Feather name="arrow-up" size={16} color={theme.textPrimary} />
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Ingresos</Text>
              <AnimatedNumber
                value={ingresos}
                formatear={formatearIngresos}
                style={[styles.statValue, { color: theme.textPrimary }]}
              />
            </View>
            <View style={[styles.statCard, { backgroundColor: theme.background, borderColor: theme.border }]}>
              <Feather name="arrow-down" size={16} color={theme.textPrimary} />
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Gastos</Text>
              <AnimatedNumber
                value={gastos}
                formatear={formatearGastos}
                style={[styles.statValue, { color: theme.textPrimary }]}
              />
            </View>
          </View>
        </View>

        <FlatList
          data={transaccionesFiltradas}
          keyExtractor={(item) => item.id.toString()}
          numColumns={esTablet ? 2 : 1}
          key={esTablet ? 'tablet' : 'phone'}
          columnWrapperStyle={esTablet ? { paddingHorizontal: 8, gap: 8 } : undefined}
          ListHeaderComponent={listaHeader}
          renderItem={({ item }) => (
            <View style={esTablet ? { flex: 1 } : undefined}>
              <TransaccionItem transaccion={item} onEliminado={eliminarDeLista} />
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Feather name="inbox" size={36} color={theme.textSecondary} />
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                {transacciones.length === 0 ? 'Aún no hay movimientos' : 'Sin resultados para estos filtros'}
              </Text>
              <Text style={[styles.emptyHint, { color: theme.textMuted }]}>
                {transacciones.length === 0 ? 'Toca el botón de abajo para agregar uno' : 'Prueba cambiar la búsqueda o el filtro'}
              </Text>
            </View>
          }
          contentContainerStyle={{ paddingBottom: 110 + insets.bottom, paddingTop: 4 }}
        />

        <Animated.View style={{ transform: [{ scale: escalaFab }], position: 'absolute', left: 24, right: 24, bottom: 28 + insets.bottom }}>
          <Pressable
            style={[styles.fab, { backgroundColor: theme.accent, position: 'relative', left: 0, right: 0, bottom: 0 }]}
            onPress={() => { presionarFab(); navigation.navigate('AgregarTransaccion'); }}
          >
            <Feather name="plus" size={20} color={theme.background} />
            <Text style={[styles.fabLabel, { color: theme.background }]}>Agregar</Text>
          </Pressable>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  hero: {
    paddingHorizontal: '5.5%',
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    marginBottom: 4,
  },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  appName: { fontSize: 11, fontWeight: '700', letterSpacing: 3 },
  fechaHoy: { fontSize: 11, fontWeight: '500', marginTop: 2 },
  configBtn: { width: 34, height: 34, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  saldoLabel: { fontSize: 12, fontWeight: '500', letterSpacing: 0.4, marginBottom: 4 },
  saldo: { fontSize: 32, fontWeight: '800', letterSpacing: -1, marginBottom: 14 },
  stats: { flexDirection: 'row', gap: 8 },
  statCard: { flex: 1, padding: 10, borderRadius: 12, borderWidth: 1, gap: 2 },
  statLabel: { fontSize: 10, fontWeight: '500', letterSpacing: 0.5 },
  statValue: { fontSize: 14, fontWeight: '700' },

  proxSection: { paddingHorizontal: 16, paddingTop: 12 },
  proxHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  proxTitulo: { fontSize: 15, fontWeight: '700' },
  proxVerTodo: { fontSize: 12, fontWeight: '600' },
  proxCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    padding: 12, borderRadius: 12, borderWidth: 1, marginBottom: 8,
  },
  proxFechaBox: { width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  proxDia: { fontSize: 16, fontWeight: '800', lineHeight: 18 },
  proxMes: { fontSize: 10, fontWeight: '600' },
  proxInfo: { flex: 1 },
  proxDesc: { fontSize: 14, fontWeight: '600' },
  proxDias: { fontSize: 11, marginTop: 2 },
  proxMonto: { fontSize: 14, fontWeight: '700' },
  divider: { height: 1, marginVertical: 16 },

  hoyCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: 14, borderWidth: 1, padding: 12,
    marginHorizontal: 16, marginTop: 12,
  },
  hoyIcono: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  hoyLabel: { fontSize: 12 },
  hoyMonto: { fontSize: 18, fontWeight: '800', marginTop: 2 },

  buscador: {
    marginHorizontal: 16, marginTop: 12,
    padding: 12, borderRadius: 12, borderWidth: 1, fontSize: 14,
  },
  filtrosRow: { flexDirection: 'row', paddingHorizontal: 16, marginTop: 10, gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1, marginRight: 6 },

  listHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 14,
  },
  listTitle: { fontSize: 17, fontWeight: '700' },
  listCount: { fontSize: 12 },

  emptyWrap: { alignItems: 'center', marginTop: 60, gap: 8 },
  emptyText: { fontSize: 16, fontWeight: '600' },
  emptyHint: { fontSize: 13 },

  fab: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 16, borderRadius: 18,
    shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 }, elevation: 10,
  },
  fabLabel: { fontWeight: '700', fontSize: 16 },
});