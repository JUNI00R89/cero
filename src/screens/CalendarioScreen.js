import { Feather } from '@expo/vector-icons';
import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Alert, Modal, TextInput, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { escalarFuente, escalarAncho } from '../utils/responsive';
import {
  obtenerRecordatorios,
  guardarRecordatorio,
  marcarPagado,
  eliminarRecordatorio,
} from '../services/recordatorios';
import { programarNotificacionRecordatorio, cancelarNotificacion } from '../services/notificaciones';
import { actualizarNotifId } from '../services/recordatorios';
import { fechaMismoDiaEnMeses } from '../utils/fechas';



const MESES = [
  'Enero','Febrero','Marzo','Abril','Mayo','Junio',
  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre',
];
const DIAS_SEMANA = ['Do','Lu','Ma','Mi','Ju','Vi','Sá'];

const CATEGORIAS = [
  { key: 'belleza',      label: 'Belleza',      icono: 'scissors',    color: '#D4537E' },
  { key: 'arriendo',    label: 'Arriendo',     icono: 'home',        color: '#EF9F27' },
  { key: 'servicios',   label: 'Servicios',    icono: 'zap',         color: '#378ADD' },
  { key: 'suscripcion', label: 'Suscripción',  icono: 'smartphone',  color: '#7F77DD' },
  { key: 'salud',       label: 'Salud',        icono: 'heart',       color: '#E24B4A' },
  { key: 'educacion',   label: 'Educación',    icono: 'book',        color: '#1D9E75' },
  { key: 'deuda',       label: 'Deuda/Cuota',  icono: 'credit-card', color: '#D85A30' },
  { key: 'otro',        label: 'Otro',         icono: 'file-text',   color: '#878787' },
];

// Esquinas de una fila dentro de una lista agrupada (una sola tarjeta).
function formaFila(i, total) {
  const r = 18;
  return {
    borderTopLeftRadius: i === 0 ? r : 0,
    borderTopRightRadius: i === 0 ? r : 0,
    borderBottomLeftRadius: i === total - 1 ? r : 0,
    borderBottomRightRadius: i === total - 1 ? r : 0,
    borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth,
  };
}

function diasEnMes(year, month) {
  return new Date(year, month + 1, 0).getDate();
}
function primerDia(year, month) {
  return new Date(year, month, 1).getDay();
}

export default function CalendarioScreen() {
  const { theme, formatear, aCOP } = useTheme();
  const { esTablet } = useResponsiveLayout();
  const insets = useSafeAreaInsets();
  const hoy = new Date();
  const [mes, setMes]               = useState(hoy.getMonth());
  const [anio, setAnio]             = useState(hoy.getFullYear());
  // Arranca con hoy elegido, así siempre se ve el botón para crear recordatorios.
  const [diaSeleccionado, setDiaSeleccionado] = useState(hoy.getDate());
  const [recordatorios, setRecordatorios]     = useState([]);
  const [modalVisible, setModalVisible]       = useState(false);

  const [formDescripcion, setFormDescripcion] = useState('');
  const [formMonto, setFormMonto]             = useState('');
  const [formCategoria, setFormCategoria]     = useState('otro');
  const [formRepetir, setFormRepetir]         = useState(false);

  const cargar = async () => {
    try {
      const data = await obtenerRecordatorios();
      setRecordatorios(Array.isArray(data) ? data : []);
    } catch (e) {
      console.log('Error cargando recordatorios:', e.message);
      setRecordatorios([]);
    }
  };

  useFocusEffect(useCallback(() => { cargar(); }, []));

  const mesPrev = () => {
    if (mes === 0) { setMes(11); setAnio(a => a - 1); }
    else setMes(m => m - 1);
  };
  const mesSig = () => {
    if (mes === 11) { setMes(0); setAnio(a => a + 1); }
    else setMes(m => m + 1);
  };

  const recsMes = recordatorios.filter(r => {
    const d = new Date(r.fecha + 'T00:00:00');
    return d.getMonth() === mes && d.getFullYear() === anio;
  });

  const diasConRec = new Set(
    recsMes.map(r => new Date(r.fecha + 'T00:00:00').getDate())
  );
  const diasConRecPendiente = new Set(
    recsMes.filter(r => !r.pagado).map(r => new Date(r.fecha + 'T00:00:00').getDate())
  );

  const recsDia = diaSeleccionado
    ? recordatorios.filter(r => {
        const d = new Date(r.fecha + 'T00:00:00');
        return d.getDate() === diaSeleccionado &&
               d.getMonth() === mes &&
               d.getFullYear() === anio;
      })
    : [];

  const totalDias = diasEnMes(anio, mes);
  const inicio    = primerDia(anio, mes);
  const celdas    = [];
  for (let i = 0; i < inicio; i++) celdas.push(null);
  for (let d = 1; d <= totalDias; d++) celdas.push(d);

  const esHoy = (d) =>
    d === hoy.getDate() && mes === hoy.getMonth() && anio === hoy.getFullYear();

  const abrirModal = () => {
    setFormDescripcion('');
    setFormMonto('');
    setFormCategoria('otro');
    setFormRepetir(false);
    setModalVisible(true);
  };

  const guardar = async () => {
    if (!formDescripcion.trim() || !formMonto.trim()) {
      Alert.alert('Campos incompletos', 'Completa descripción y monto.');
      return;
    }
    const montoCOP = aCOP(formMonto); // escrito en la moneda elegida
    if (!Number.isFinite(montoCOP) || montoCOP <= 0) {
      Alert.alert('Monto inválido', 'Escribe un monto mayor a cero.');
      return;
    }
    const dia = diaSeleccionado || hoy.getDate();
    const mm  = String(mes + 1).padStart(2, '0');
    const dd  = String(dia).padStart(2, '0');
    const fecha = `${anio}-${mm}-${dd}`;

    try {
      const nuevo = await guardarRecordatorio({
        descripcion:    formDescripcion.trim(),
        monto:          montoCOP,
        categoria:      formCategoria,
        fecha,
        repetirMensual: formRepetir,
      });
  const notifId = await programarNotificacionRecordatorio(nuevo);
      if (notifId) {
        await actualizarNotifId(nuevo.id, notifId);
      }

      if (formRepetir) {
        for (let i = 1; i <= 11; i++) {
          // Fecha local y sin desbordar meses cortos (ver utils/fechas).
          const f2 = fechaMismoDiaEnMeses(anio, mes, dia, i);
          const repetido = await guardarRecordatorio({
            descripcion:    formDescripcion.trim(),
            monto:          montoCOP,
            categoria:      formCategoria,
            fecha:          f2,
            repetirMensual: true,
          });
          // Cada mes avisa igual que el primero.
          const idRepetido = await programarNotificacionRecordatorio(repetido);
          if (idRepetido) await actualizarNotifId(repetido.id, idRepetido);
        }
      }
    } catch (e) {
      console.log('Error guardando recordatorio:', e.message);
      Alert.alert('Error', 'No se pudo guardar el recordatorio.');
    }

    setModalVisible(false);
    await cargar();
  };

  const togglePagado = async (id) => {
    try {
      await marcarPagado(id);
      await cargar();
    } catch (e) {
      console.log('Error marcando pagado:', e.message);
    }
  };

  const borrar = (id) => {
    Alert.alert(
      'Eliminar recordatorio',
      '¿Seguro que quieres borrarlo?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar', style: 'destructive',
       onPress: async () => {
              const rec = recordatorios.find((r) => r.id === id);
              if (rec?.notifId) await cancelarNotificacion(rec.notifId);
              await eliminarRecordatorio(id);
              await cargar();
            },
        },
      ]
    );
  };

  const catInfo = (key) => CATEGORIAS.find(c => c.key === key) || CATEGORIAS[7];
  const totalPendiente = recsMes.filter(r => !r.pagado).reduce((s, r) => s + r.monto, 0);

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>

      {/* Encabezado: lo que falta por pagar, el mes y las flechas */}
      <View style={[styles.mesHeader, { paddingTop: insets.top + 10 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.pendienteLabel, { color: theme.textMuted }]}>
            {totalPendiente > 0 ? `${formatear(totalPendiente)} por pagar` : 'Todo al día'}
          </Text>
          <Text style={[styles.mesTitulo, { color: theme.textPrimary }]}>
            {MESES[mes]} {anio}
          </Text>
        </View>
        <TouchableOpacity
          onPress={mesPrev}
          style={[styles.navBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
          accessibilityLabel="Mes anterior"
        >
          <Feather name="chevron-left" size={18} color={theme.textPrimary} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={mesSig}
          style={[styles.navBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
          accessibilityLabel="Mes siguiente"
        >
          <Feather name="chevron-right" size={18} color={theme.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>

        <View style={[styles.calTarjeta, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        {/* Días de la semana */}
        <View style={styles.semanasRow}>
          {DIAS_SEMANA.map(d => (
            <Text key={d} style={[styles.diaSemana, { color: theme.textMuted }]}>{d}</Text>
          ))}
        </View>

        {/* Grid calendario */}
        <View style={styles.grid}>
          {celdas.map((dia, i) => {
            if (!dia) return <View key={`e-${i}`} style={styles.celda} />;
            const seleccionado = dia === diaSeleccionado;
            const conRec       = diasConRec.has(dia);
            const pendiente    = diasConRecPendiente.has(dia);
            const today        = esHoy(dia);
            return (
              <TouchableOpacity
                key={`d-${dia}`}
                style={styles.celda}
                onPress={() => setDiaSeleccionado(dia === diaSeleccionado ? null : dia)}
              >
                {/* Hoy: cuadrito redondeado relleno. Elegido: aro fino de color.
                    El punto (pago pendiente o pagado) va siempre debajo. */}
                {/* Caja de tamaño fijo: la marca de hoy o del día elegido va
                    dentro, así ninguna fila cambia de alto. */}
                <View style={styles.diaNumWrap}>
                <View style={[
                  styles.diaMarca,
                  today && { backgroundColor: theme.accent, borderRadius: 8, width: escalarAncho(26), height: escalarAncho(24) },
                  seleccionado && !today && {
                    borderColor: theme.accent, borderWidth: 1.5, borderRadius: escalarAncho(15),
                  },
                ]}>
                  <Text style={[
                    styles.diaNum,
                    { color: today ? theme.background : seleccionado ? theme.accent : theme.textPrimary },
                    (today || seleccionado) && { fontWeight: '800' },
                  ]}>{dia}</Text>
                </View>
                </View>
                <View style={[
                  styles.punto,
                  {
                    backgroundColor: seleccionado && !conRec
                      ? 'transparent'
                      : !conRec
                        ? 'transparent'
                        : pendiente ? theme.accent : theme.textMuted,
                  },
                ]} />
              </TouchableOpacity>
            );
          })}
        </View>
        </View>

        {/* Leyenda de las marcas del calendario */}
        <View style={styles.leyenda}>
          <View style={styles.leyendaItem}>
            <View style={[styles.leyendaHoy, { backgroundColor: theme.accent }]} />
            <Text style={[styles.leyendaTexto, { color: theme.textMuted }]}>Hoy</Text>
          </View>
          <View style={styles.leyendaItem}>
            <View style={[styles.leyendaElegido, { borderColor: theme.accent }]} />
            <Text style={[styles.leyendaTexto, { color: theme.textMuted }]}>Elegido</Text>
          </View>
          <View style={styles.leyendaItem}>
            <View style={[styles.punto, { backgroundColor: theme.accent, marginTop: 0 }]} />
            <Text style={[styles.leyendaTexto, { color: theme.textMuted }]}>Pago pendiente</Text>
          </View>
        </View>

        {!diaSeleccionado && (
          <Text style={[styles.pista, { color: theme.textMuted }]}>
            Toca un día para ver o crear recordatorios
          </Text>
        )}

        {/* Recordatorios del día seleccionado */}
        {diaSeleccionado && (
          <View style={styles.seccion}>
            <View style={styles.seccionHeader}>
              <Text style={[styles.seccionTitulo, { color: theme.textPrimary }]}>
                {diaSeleccionado} de {MESES[mes].toLowerCase()}
              </Text>
              <TouchableOpacity
                style={[styles.addBtn, { backgroundColor: theme.accent + '25' }]}
                onPress={abrirModal}
              >
                <Feather name="plus" size={13} color={theme.accent} />
                <Text style={[styles.addBtnText, { color: theme.accent }]}>Recordatorio</Text>
              </TouchableOpacity>
            </View>

            {recsDia.length === 0 ? (
              <View style={[styles.emptyDia, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Feather name="calendar" size={26} color={theme.textSecondary} />
                <Text style={[styles.emptyDiaText, { color: theme.textSecondary }]}>
                  Sin recordatorios este día
                </Text>
              </View>
            ) : (
              recsDia.map((rec, i) => {
                const cat = catInfo(rec.categoria);
                return (
                  <View
                    key={rec.id}
                    style={[
                      styles.recCard,
                      { backgroundColor: theme.surface, borderColor: theme.border },
                      formaFila(i, recsDia.length),
                    ]}
                  >
                    <View style={[styles.recIcono, { backgroundColor: cat.color + '26' }, rec.pagado && { opacity: 0.5 }]}>
                      <Feather name={cat.icono} size={18} color={cat.color} />
                    </View>
                    <View style={styles.recInfo}>
                      <Text style={[styles.recDesc, { color: theme.textPrimary },
                        rec.pagado && { textDecorationLine: 'line-through' }]}>
                        {rec.descripcion}
                      </Text>
                      <Text style={[styles.recCat, { color: theme.textSecondary }]}>
                        {cat.label}{rec.repetirMensual ? '  ·  Repite cada mes' : ''}
                      </Text>
                    </View>
                    <Text style={[styles.recMonto, { color: rec.pagado ? theme.textMuted : theme.textPrimary }]}>
                      {formatear(Number(rec.monto))}
                    </Text>
                    <TouchableOpacity onPress={() => togglePagado(rec.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Feather name={rec.pagado ? 'check-circle' : 'circle'} size={19} color={rec.pagado ? theme.accent : theme.textMuted} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => borrar(rec.id)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Feather name="trash-2" size={16} color={theme.textMuted} />
                    </TouchableOpacity>
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* Lista del mes completo */}
        {recsMes.length > 0 && (
          <View style={styles.seccion}>
            <Text style={[styles.seccionSub, { color: theme.textMuted }]}>
              Todo el mes
            </Text>
            {recsMes
              .sort((a, b) => a.fecha.localeCompare(b.fecha))
              .map((rec, i, lista) => {
                const cat   = catInfo(rec.categoria);
                const fecha = new Date(rec.fecha + 'T00:00:00');
                return (
                  <View
                    key={rec.id}
                    style={[
                      styles.recCardCompacto,
                      { backgroundColor: theme.surface, borderColor: theme.border },
                      formaFila(i, lista.length),
                      rec.pagado && { opacity: 0.5 },
                    ]}
                  >
                    <Text style={[styles.recDiaNum, { color: theme.accent }]}>
                      {String(fecha.getDate()).padStart(2, '0')}
                    </Text>
                    <Feather name={cat.icono} size={16} color={cat.color} style={{ marginHorizontal: 8 }} />
                    <Text style={[styles.recDescComp, { color: theme.textPrimary },
                      rec.pagado && { textDecorationLine: 'line-through' }]} numberOfLines={1}>
                      {rec.descripcion}
                    </Text>
                    <Text style={[styles.recMontoComp, { color: theme.textPrimary }]}>
                      {formatear(Number(rec.monto))}
                    </Text>
                    <TouchableOpacity onPress={() => togglePagado(rec.id)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                      <Feather name={rec.pagado ? 'check-circle' : 'circle'} size={18} color={rec.pagado ? theme.accent : theme.textMuted} />
                    </TouchableOpacity>
                  </View>
                );
              })}
          </View>
        )}
      </ScrollView>

      {/* Modal agregar */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setModalVisible(false)}
          />
          <View style={[
            styles.modalSheet,
            { backgroundColor: theme.surface, borderColor: theme.border },
            esTablet && { maxWidth: 480, alignSelf: 'center', width: '100%' },
          ]}>
            <View style={[styles.modalHandle, { backgroundColor: theme.border }]} />
            <Text style={[styles.modalTitulo, { color: theme.textPrimary }]}>
              Recordatorio — {diaSeleccionado} de {MESES[mes].toLowerCase()}
            </Text>

            <Text style={[styles.mLabel, { color: theme.textSecondary }]}>¿Qué debes pagar?</Text>
            <TextInput
              style={[styles.mInput, { backgroundColor: theme.background, borderColor: theme.border, color: theme.textPrimary }]}
              placeholder="Ej: Arriendo, Netflix, Salón…"
              placeholderTextColor={theme.textMuted}
              value={formDescripcion}
              onChangeText={setFormDescripcion}
            />

            <Text style={[styles.mLabel, { color: theme.textSecondary }]}>Monto</Text>
            <View style={[styles.mMontoRow, { backgroundColor: theme.background, borderColor: theme.border }]}>
              <Text style={[styles.mMontoPrefix, { color: theme.textSecondary }]}>$</Text>
              <TextInput
                style={[styles.mMontoInput, { color: theme.textPrimary }]}
                placeholder="0"
                placeholderTextColor={theme.textMuted}
                keyboardType="numeric"
                value={formMonto}
                onChangeText={setFormMonto}
              />
            </View>

            <Text style={[styles.mLabel, { color: theme.textSecondary }]}>Categoría</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 2 }}>
                {CATEGORIAS.map(cat => {
                  const activo = formCategoria === cat.key;
                  return (
                    <TouchableOpacity
                      key={cat.key}
                      style={[
                        styles.catChip,
                        { backgroundColor: theme.background, borderColor: theme.border },
                        activo && { backgroundColor: theme.accent + '22', borderColor: theme.accent },
                      ]}
                      onPress={() => setFormCategoria(cat.key)}
                    >
                      <Feather name={cat.icono} size={15} color={activo ? theme.accent : theme.textSecondary} />
                      <Text style={[styles.catLabel, { color: activo ? theme.accent : theme.textSecondary, fontWeight: activo ? '700' : '400' }]}>
                        {cat.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <TouchableOpacity
              style={[styles.repetirRow, { backgroundColor: theme.background, borderColor: theme.border }]}
              onPress={() => setFormRepetir(r => !r)}
            >
              <View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Feather name="repeat" size={14} color={theme.textPrimary} />
                  <Text style={[styles.repetirLabel, { color: theme.textPrimary }]}>Repetir mensual</Text>
                </View>
                <Text style={[styles.repetirDesc, { color: theme.textMuted }]}>
                  Se creará el mismo día cada mes por 1 año
                </Text>
              </View>
              <View style={[styles.toggle, { backgroundColor: formRepetir ? theme.accent : theme.border }]}>
                <View style={[styles.toggleThumb, { left: formRepetir ? 22 : 2 }]} />
              </View>
            </TouchableOpacity>

            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={[styles.btnCancelar, { borderColor: theme.border }]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={[styles.btnCancelarText, { color: theme.textSecondary }]}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btnGuardar, { backgroundColor: theme.accent }]}
                onPress={guardar}
              >
                <Text style={[styles.btnGuardarText, { color: theme.background }]}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },

  mesHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 20, paddingBottom: 12,
  },
  navBtn: {
    width: 40, height: 40, borderRadius: 20, borderWidth: 0,
    alignItems: 'center', justifyContent: 'center',
  },
  mesTitulo:       { fontSize: 20, fontWeight: '800', marginTop: 2 },
  pendienteLabel:  { fontSize: 12, fontWeight: '500' },

  calTarjeta: { marginHorizontal: 16, borderRadius: 22, borderWidth: 0, paddingHorizontal: 8, paddingBottom: 10 },
  semanasRow: { flexDirection: 'row', paddingVertical: 10 },
  diaSemana:  { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700' },

  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  leyenda: { flexDirection: 'row', gap: 16, paddingHorizontal: 24, marginTop: 10 },
  leyendaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  leyendaHoy: { width: 14, height: 12, borderRadius: 4 },
  leyendaElegido: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5 },
  leyendaTexto: { fontSize: 11 },
  pista: { textAlign: 'center', fontSize: 13, marginTop: 20 },
  seccionSub: { fontSize: 12, fontWeight: '700', marginBottom: 6, marginLeft: 4 },
celda: {
    // Un poco menos de 1/7: con el redondeo de algunas pantallas el séptimo
    // día (sábado) no cabía y pasaba a la fila siguiente.
    // Alto fijo en vez de aspectRatio: con ancho en % el alto calculado
    // dejaba espacio vacío al final del calendario.
    width: "14.28%", height: escalarAncho(48),
    alignItems: 'center', justifyContent: 'center',
  },
  diaNumWrap: {
    width: escalarAncho(30), height: escalarAncho(30),
    alignItems: 'center', justifyContent: 'center',
  },
  diaMarca: {
    width: escalarAncho(30), height: escalarAncho(30),
    alignItems: 'center', justifyContent: 'center',
  },
  diaNum:     { fontSize: escalarFuente(14), fontWeight: '500' },
  punto:      { width: 5, height: 5, borderRadius: 3, marginTop: 3 },

  seccion:       { paddingHorizontal: 16, paddingTop: 16 },
  seccionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  seccionTitulo: { fontSize: 16, fontWeight: '700' },
  addBtn:        { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 },
  addBtnText:    { fontWeight: '700', fontSize: 13 },

  emptyDia:     { alignItems: 'center', padding: 24, borderRadius: 18, borderWidth: 0, gap: 8 },
  emptyDiaText: { fontSize: 14 },

  recCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 12, paddingHorizontal: 14,
  },
  recIcono: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  recInfo:  { flex: 1 },
  recDesc:  { fontSize: 15, fontWeight: '600' },
  recCat:   { fontSize: 11, marginTop: 2 },
  recMonto: { fontSize: 15, fontWeight: '700' },

  recCardCompacto: {
    flexDirection: 'row', alignItems: 'center',
    padding: 12, gap: 2,
  },
  recDiaNum:    { fontSize: 18, fontWeight: '800', width: 32, textAlign: 'center' },
  recDescComp:  { flex: 1, fontSize: 13, fontWeight: '500', marginHorizontal: 4 },
  recMontoComp: { fontSize: 13, fontWeight: '700', marginRight: 8 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  modalSheet: {
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    borderWidth: 1, padding: 20, paddingBottom: 34,
  },
  modalHandle:  { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 18 },
  modalTitulo:  { fontSize: 18, fontWeight: '800', marginBottom: 18 },

  mLabel:       { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8 },
  mInput:       { borderWidth: 1, borderRadius: 12, padding: 13, fontSize: 15, marginBottom: 16 },
  mMontoRow:    { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, gap: 6, marginBottom: 16 },
  mMontoPrefix: { fontSize: 24, fontWeight: '700' },
  mMontoInput:  { flex: 1, fontSize: 28, fontWeight: '800' },

  catChip:  { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1.5 },
  catLabel: { fontSize: 12 },

  repetirRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderRadius: 12, borderWidth: 1, marginBottom: 20 },
  repetirLabel: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  repetirDesc:  { fontSize: 11 },
  toggle:       { width: 46, height: 26, borderRadius: 13, position: 'relative' },
  toggleThumb:  { position: 'absolute', top: 3, width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff' },

  modalBtns:       { flexDirection: 'row', gap: 10 },
  btnCancelar:     { flex: 1, paddingVertical: 14, borderRadius: 14, borderWidth: 1, alignItems: 'center' },
  btnCancelarText: { fontWeight: '600', fontSize: 15 },
  btnGuardar:      { flex: 2, paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
  btnGuardarText:  { fontWeight: '700', fontSize: 15 },
});