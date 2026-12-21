import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  View, FlatList, Text, StyleSheet,
  TouchableOpacity, TextInput, ScrollView,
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
import DeudasResumen from '../components/DeudasResumen';
import AnimatedNumber from '../components/AnimatedNumber';
import PressableScale from '../components/PressableScale';
import { fechaLocalHoy } from '../utils/fechas';
import { tomarPagoPendiente } from '../services/notificacionesPago';
import CuantoPuedoGastar from '../components/CuantoPuedoGastar';
import ConsejoSemana from '../components/ConsejoSemana';
import { obtenerPresupuestos } from '../services/presupuestos';
import { coloresFlujo } from '../constants/coloresCategoria';



const USUARIO_ID = 1;
const MESES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

const DIAS_CORTO = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

function mesISO(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// "Hoy", "Ayer" o "Lun 14 dic" para los encabezados de la lista.
function tituloDia(fechaStr) {
  if (!fechaStr) return 'Sin fecha';
  const hoy = fechaLocalHoy();
  const ayer = new Date();
  ayer.setDate(ayer.getDate() - 1);
  const ayerStr = `${mesISO(ayer)}-${String(ayer.getDate()).padStart(2, '0')}`;
  if (fechaStr === hoy) return 'Hoy';
  if (fechaStr === ayerStr) return 'Ayer';
  const d = new Date(fechaStr + 'T00:00:00');
  return `${DIAS_CORTO[d.getDay()]} ${d.getDate()} ${MESES_CORTO[d.getMonth()]}`;
}

// Separa los decimales del monto ya formateado ("US$1.240,50" -> "US$1.240" + ",50")
// para dibujarlos más pequeños. COP no tiene decimales y queda igual.
function partirDecimales(texto) {
  const m = texto.match(/^(.*)([.,]\d{2})$/);
  return m ? [m[1], m[2]] : [texto, ''];
}

function fechaBonitaHoy() {
  const d = new Date();
  return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES_CORTO[d.getMonth()]}`;
}

export default function HomeScreen({ navigation }) {
  const { theme, modo, nombreUsuario, formatear } = useTheme();
  const { esTablet } = useResponsiveLayout();
  const insets = useSafeAreaInsets();
  const flujo = coloresFlujo(modo);
  const [transacciones, setTransacciones] = useState([]);
  const [total, setTotal] = useState(0);
  const [gastos, setGastos] = useState(0);
  const [ingresos, setIngresos] = useState(0);
  const [proximos, setProximos] = useState([]);
  const [gastadoHoy, setGastadoHoy] = useState(0);
  const [presupuestos, setPresupuestos] = useState({});

  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('TODOS');
  const [filtroCategoria, setFiltroCategoria] = useState(null);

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

    obtenerPresupuestos().then(setPresupuestos).catch(() => {});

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

  // Gastos de este mes contra el mismo tramo del mes anterior (del 1 al día
  // de hoy), para que la comparación sea justa a mitad de mes.
  const comparacionMes = useMemo(() => {
    const hoy = new Date();
    const anterior = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
    const mesActual = mesISO(hoy);
    const mesAnterior = mesISO(anterior);
    let actual = 0, previo = 0;
    transacciones.forEach((t) => {
      if (t.tipo !== 'GASTO' || !t.fecha) return;
      if (t.fecha.startsWith(mesActual)) actual += Number(t.monto);
      else if (t.fecha.startsWith(mesAnterior) && Number(t.fecha.slice(8, 10)) <= hoy.getDate()) {
        previo += Number(t.monto);
      }
    });
    if (previo <= 0) return null;
    return { pct: Math.round(((actual - previo) / previo) * 100), mes: MESES_CORTO[anterior.getMonth()] };
  }, [transacciones]);

  // Suma de todos los presupuestos de Ajustes contra lo gastado este mes en esas categorías.
  const presupuestoMes = useMemo(() => {
    const categorias = Object.keys(presupuestos || {});
    const limite = categorias.reduce((acc, c) => acc + Number(presupuestos[c] || 0), 0);
    if (limite <= 0) return null;
    const mes = mesISO(new Date());
    const gastado = transacciones
      .filter((t) => t.tipo === 'GASTO' && t.fecha?.startsWith(mes) && categorias.includes(t.categoria?.nombre))
      .reduce((acc, t) => acc + Number(t.monto), 0);
    return { pct: Math.round((gastado / limite) * 100) };
  }, [presupuestos, transacciones]);

  // Lista agrupada por día: cabeceras ("Hoy", "Ayer"…) y cada movimiento con
  // su posición dentro del grupo, para dibujarlos como una sola tarjeta.
  const filasLista = useMemo(() => {
    const ordenadas = [...transaccionesFiltradas].sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
    const filas = [];
    let i = 0;
    while (i < ordenadas.length) {
      const fecha = ordenadas[i].fecha;
      let j = i;
      while (j < ordenadas.length && ordenadas[j].fecha === fecha) j++;
      filas.push({ clave: `dia-${fecha}-${i}`, cabecera: tituloDia(fecha) });
      for (let k = i; k < j; k++) {
        const n = j - i;
        const posicion = n === 1 ? 'unico' : k === i ? 'primero' : k === j - 1 ? 'ultimo' : 'medio';
        filas.push({ clave: `t-${ordenadas[k].id}`, transaccion: ordenadas[k], posicion });
      }
      i = j;
    }
    return filas;
  }, [transaccionesFiltradas]);

  const eliminarDeLista = (id) => {
    setTransacciones((prev) => prev.filter((t) => t.id !== id));
  };

  // Formateadores para AnimatedNumber (reciben el valor ya interpolado en cada frame)
  // Todos en la moneda elegida en Ajustes (ver utils/moneda.js).
  const formatearSaldo = (n) => formatear(n, { signo: true });
  const formatearIngresos = (n) => `+${formatear(n)}`;
  const formatearGastos = (n) => `−${formatear(n)}`;
  const formatearGastadoHoy = (n) => formatear(n);

  const colorPresupuesto = !presupuestoMes
    ? theme.accent
    : presupuestoMes.pct > 100 ? flujo.gasto : presupuestoMes.pct >= 80 ? '#EF9F27' : theme.accent;

  const listaHeader = (
    <>
      <View style={[styles.encabezado, { paddingTop: insets.top + 10 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.fechaHoy, { color: theme.textMuted }]}>{fechaBonitaHoy()}</Text>
          <Text style={[styles.saludo, { color: theme.textPrimary }]} numberOfLines={1}>
            {nombreUsuario ? `Hola, ${nombreUsuario}` : 'Hola de nuevo'}
          </Text>
        </View>
        <PressableScale
          style={[styles.botonRedondo, { backgroundColor: theme.surface, borderColor: theme.border }]}
          onPress={() => navigation.navigate('Conversor')}
          escalaMin={0.9}
          accessibilityLabel="Abrir conversor de monedas"
        >
          <Feather name="refresh-cw" size={17} color={theme.textPrimary} />
        </PressableScale>
      </View>

      <View style={[styles.balanceCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={styles.balanceFila}>
          <Text style={[styles.saldoLabel, { color: theme.textSecondary }]}>Balance total</Text>
          {comparacionMes && (
            <View style={[styles.chipMes, {
              backgroundColor: (comparacionMes.pct <= 0 ? flujo.ingreso : flujo.gasto) + '22',
            }]}>
              <Feather
                name={comparacionMes.pct <= 0 ? 'trending-down' : 'trending-up'}
                size={11}
                color={comparacionMes.pct <= 0 ? flujo.ingreso : flujo.gasto}
              />
              <Text style={[styles.chipTexto, { color: comparacionMes.pct <= 0 ? flujo.ingreso : flujo.gasto }]}>
                Gastos {Math.abs(comparacionMes.pct)}% {comparacionMes.pct <= 0 ? 'menos' : 'más'} que {comparacionMes.mes}
              </Text>
            </View>
          )}
        </View>
        <AnimatedNumber
          value={total}
          formatear={formatearSaldo}
          renderTexto={(texto) => {
            const [entero, decimales] = partirDecimales(texto);
            return (
              // En rojo si el balance es negativo; en el color de acento si no.
              <Text style={[styles.saldo, { color: total < 0 ? flujo.gasto : theme.accent }]} numberOfLines={1} adjustsFontSizeToFit>
                {entero}
                <Text style={[styles.saldoDecimales, { color: theme.textSecondary }]}>{decimales}</Text>
              </Text>
            );
          }}
        />
        <View style={styles.stats}>
          <View style={[styles.statCard, { backgroundColor: theme.background }]}>
            <View style={[styles.statIcono, { backgroundColor: flujo.ingreso + '26' }]}>
              <Feather name="arrow-up-right" size={16} color={flujo.ingreso} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Ingresos</Text>
              <AnimatedNumber
                value={ingresos}
                formatear={formatearIngresos}
                style={[styles.statValue, { color: theme.textPrimary }]}
              />
            </View>
          </View>
          <View style={[styles.statCard, { backgroundColor: theme.background }]}>
            <View style={[styles.statIcono, { backgroundColor: flujo.gasto + '26' }]}>
              <Feather name="arrow-down-right" size={16} color={flujo.gasto} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Gastos</Text>
              <AnimatedNumber
                value={gastos}
                formatear={formatearGastos}
                style={[styles.statValue, { color: theme.textPrimary }]}
              />
            </View>
          </View>
        </View>
        {presupuestoMes && (
          <View style={{ marginTop: 12 }}>
            <View style={styles.balanceFila}>
              <Text style={[styles.presupuestoLabel, { color: theme.textSecondary }]}>Presupuesto del mes</Text>
              <Text style={[styles.presupuestoLabel, { color: colorPresupuesto }]}>{presupuestoMes.pct}%</Text>
            </View>
            <View style={[styles.barraFondo, { backgroundColor: theme.border }]}>
              <View style={[styles.barraRelleno, {
                width: `${Math.min(presupuestoMes.pct, 100)}%`,
                backgroundColor: colorPresupuesto,
              }]} />
            </View>
          </View>
        )}
      </View>

      <ResumenSemanal transacciones={transacciones} />
      <EntradaRapida onGuardado={cargarDatos} />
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
                  {formatear(Number(rec.monto))}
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
      <PresupuestosResumen transacciones={transacciones} />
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
              styles.filtroChip,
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
            style={[styles.filtroChip, { borderColor: theme.border }, !filtroCategoria && { backgroundColor: theme.accent }]}
          >
            <Text style={{ color: !filtroCategoria ? theme.background : theme.textPrimary, fontSize: escalarFuente(13) }}>Todas</Text>
          </TouchableOpacity>
          {categoriasDisponibles.map((cat) => (
            <TouchableOpacity
              key={cat}
              onPress={() => setFiltroCategoria(cat)}
              style={[styles.filtroChip, { borderColor: theme.border }, filtroCategoria === cat && { backgroundColor: theme.accent }]}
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

        <FlatList
          data={esTablet ? transaccionesFiltradas : filasLista}
          keyExtractor={(item) => (esTablet ? item.id.toString() : item.clave)}
          numColumns={esTablet ? 2 : 1}
          key={esTablet ? 'tablet' : 'phone'}
          columnWrapperStyle={esTablet ? { paddingHorizontal: 8, gap: 8 } : undefined}
          ListHeaderComponent={listaHeader}
          renderItem={({ item }) => {
            if (esTablet) {
              return (
                <View style={{ flex: 1 }}>
                  <TransaccionItem transaccion={item} onEliminado={eliminarDeLista} />
                </View>
              );
            }
            if (item.cabecera) {
              return <Text style={[styles.cabeceraDia, { color: theme.textMuted }]}>{item.cabecera}</Text>;
            }
            return (
              <TransaccionItem
                transaccion={item.transaccion}
                onEliminado={eliminarDeLista}
                posicion={item.posicion}
                mostrarFecha={false}
              />
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Feather name="inbox" size={36} color={theme.textSecondary} />
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                {transacciones.length === 0 ? 'Aún no hay movimientos' : 'Sin resultados para estos filtros'}
              </Text>
              <Text style={[styles.emptyHint, { color: theme.textMuted }]}>
                {transacciones.length === 0 ? 'Toca el botón + para agregar uno' : 'Prueba cambiar la búsqueda o el filtro'}
              </Text>
            </View>
          }
          contentContainerStyle={{ paddingBottom: 24 }}
        />

      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  encabezado: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 20, paddingBottom: 12,
  },
  fechaHoy: { fontSize: 12, fontWeight: '500' },
  saludo: { fontSize: 20, fontWeight: '800', marginTop: 2 },
  botonRedondo: {
    width: 40, height: 40, borderRadius: 20, borderWidth: 1,
    justifyContent: 'center', alignItems: 'center',
  },

  balanceCard: { marginHorizontal: 16, borderRadius: 22, borderWidth: 1, padding: 16 },
  balanceFila: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  saldoLabel: { fontSize: 12, fontWeight: '500', letterSpacing: 0.4 },
  chipMes: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, flexShrink: 1,
  },
  chipTexto: { fontSize: 10, fontWeight: '600' },
  saldo: { fontSize: 34, fontWeight: '800', letterSpacing: -1, marginTop: 2, marginBottom: 14 },
  saldoDecimales: { fontSize: 20, fontWeight: '700', letterSpacing: 0 },
  stats: { flexDirection: 'row', gap: 8 },
  statCard: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 14 },
  statIcono: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  statLabel: { fontSize: 10, fontWeight: '500', letterSpacing: 0.5 },
  statValue: { fontSize: 13, fontWeight: '700' },
  presupuestoLabel: { fontSize: 11, fontWeight: '600' },
  barraFondo: { height: 6, borderRadius: 3, marginTop: 6, overflow: 'hidden' },
  barraRelleno: { height: 6, borderRadius: 3 },
  cabeceraDia: { fontSize: 12, fontWeight: '700', paddingHorizontal: 20, paddingTop: 14, paddingBottom: 6 },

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
  filtroChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1, marginRight: 6 },

  listHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 14,
  },
  listTitle: { fontSize: 17, fontWeight: '700' },
  listCount: { fontSize: 12 },

  emptyWrap: { alignItems: 'center', marginTop: 60, gap: 8 },
  emptyText: { fontSize: 16, fontWeight: '600' },
  emptyHint: { fontSize: 13 },

});