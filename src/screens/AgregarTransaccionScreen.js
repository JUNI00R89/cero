import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, TextInput, StyleSheet,
  TouchableOpacity, Alert, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { crear, actualizar } from '../services/offlineTransacciones';
import { obtenerCategorias } from '../services/categorias';
import { useTheme } from '../context/ThemeContext';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import SelectorRecibo from '../components/SelectorRecibo';
import ModalNuevaCategoria from '../components/ModalNuevaCategoria';
import { fechaLocalHoy, horaLocalAhora } from '../utils/fechas';
import { calcularDatosWidget } from '../utils/widgetData';
import { refrescarWidgets } from '../widgets/renderizarWidgets';
import { actualizarNotificacionPermanente, sincronizarRecordatorioGasto } from '../services/notificaciones';
import { calcularCuantoPuedoGastar, simularImpacto } from '../services/presupuestoDiario';
import { obtenerBolsillos } from '../services/bolsillos';

const USUARIO_ID = 1;

// Solo avisa si la compra "pesa" al menos medio día de presupuesto —
// evita mostrar el aviso de impacto en cada café de $8.000.
const UMBRAL_IMPACTO_DIAS = 0.5;

// Refresca el widget "Gastado hoy" al instante después de guardar una
// transacción, en vez de esperar hasta 30 min al próximo ciclo automático
// (updatePeriodMillis en app.json). Solo aplica en Android — el widget no
// existe en iOS — y cualquier error se ignora en silencio: si el widget no
// se pudo refrescar ahora mismo, igual se pondrá al día en su próximo ciclo
// automático, así que nunca debe bloquear ni afectar el guardado real de
// la transacción.
async function actualizarWidgetInmediato() {
  // Con un movimiento guardado hoy, el recordatorio de hoy ya no hace falta.
  await sincronizarRecordatorioGasto();
  if (Platform.OS !== 'android') return;
  try {
    const info = await calcularDatosWidget();
    // El gasto nuevo cambia "Gastado hoy" y puede cambiar el consejo.
    await refrescarWidgets(info);
    await actualizarNotificacionPermanente(info);
  } catch (e) {
    console.log('No se pudo refrescar el widget de inmediato:', e.message);
  }
}

const CUENTAS = [
  { key: 'Efectivo',      icono: 'dollar-sign' },
  { key: 'Tarjeta',       icono: 'credit-card' },
  { key: 'Ahorros',       icono: 'briefcase' },
  { key: 'Transferencia', icono: 'repeat' },
  { key: 'Cuenta',        icono: 'home' },
];

export default function AgregarTransaccionScreen({ navigation, route }) {
  const transaccionEditar = route?.params?.transaccion || null;
  // Viene del detector de pagos por notificación (ver notificacionesPago.js):
  // nunca se guarda solo, llega aquí para que el usuario confirme o edite
  // antes de tocar "Guardar", igual que cualquier otra transacción nueva.
  const pagoPrellenado = route?.params?.prellenado || null;
  const { theme, formatear, aCOP, montoParaEditar, simboloMoneda } = useTheme();
  const { esTablet } = useResponsiveLayout();
  const insets = useSafeAreaInsets();

  const [categorias, setCategorias] = useState([]);
  const [modalCategoriaVisible, setModalCategoriaVisible] = useState(false);

  const [monto, setMonto]           = useState(transaccionEditar ? montoParaEditar(transaccionEditar.monto) : pagoPrellenado ? montoParaEditar(pagoPrellenado.monto) : '');
  const [descripcion, setDescripcion] = useState(transaccionEditar?.descripcion || pagoPrellenado?.descripcion || '');
  const [tipo, setTipo]             = useState(transaccionEditar?.tipo || pagoPrellenado?.tipo || 'GASTO');
  const [categoriaId, setCategoriaId] = useState(null);
  const [guardando, setGuardando]   = useState(false);
  const [reciboUri, setReciboUri]   = useState(transaccionEditar?.reciboUri || null);
  const [cuenta, setCuenta]         = useState(transaccionEditar?.metodoPago || transaccionEditar?.fuente || (pagoPrellenado ? 'Transferencia' : 'Efectivo'));
  const [bolsillos, setBolsillos] = useState([]);
  const [bolsilloId, setBolsilloId] = useState(transaccionEditar?.bolsilloId || null);

  // Datos para el "modo anti-impulsos": cuánto puede gastar hoy, para
  // simular el impacto del monto que el usuario está escribiendo.
  const [datosPresupuesto, setDatosPresupuesto] = useState(null);

  const cargarCategorias = async () => {
    const lista = await obtenerCategorias();
    setCategorias(lista);

    // Si estamos editando, ubicar la categoría de la transacción por nombre.
    // Si es nueva, y aún no hay categoría elegida, usar la primera de la lista.
    if (categoriaId === null) {
      const nombreBuscado = transaccionEditar?.categoria?.nombre;
      const encontrada = nombreBuscado
        ? lista.find((c) => c.nombre === nombreBuscado)
        : null;
      setCategoriaId(encontrada ? encontrada.id : lista[0]?.id);
    }
  };

  useFocusEffect(useCallback(() => { cargarCategorias(); }, []));
  useFocusEffect(useCallback(() => { obtenerBolsillos().then(setBolsillos); }, []));

  useEffect(() => {
    // Solo tiene sentido para transacciones NUEVAS. Si es una edición, el
    // monto original ya está contado en el balance actual — simular su
    // impacto otra vez sumaría el gasto dos veces y daría un número falso.
    if (!transaccionEditar) {
      calcularCuantoPuedoGastar()
        .then(setDatosPresupuesto)
        .catch((e) => console.log('No se pudo calcular el impacto del gasto:', e.message));
    }
  }, []);

  const esGasto = tipo === 'GASTO';

  const impacto = useMemo(() => {
    if (transaccionEditar || !esGasto || !datosPresupuesto) return null;
    const valor = aCOP(monto);
    if (!valor || valor <= 0) return null;
    const resultado = simularImpacto(datosPresupuesto, valor);
    if (resultado.diasQueConsume < UMBRAL_IMPACTO_DIAS) return null;
    return resultado;
  }, [monto, esGasto, datosPresupuesto, transaccionEditar, aCOP]);

  const guardar = async () => {
    if (guardando) return;
    if (!monto || !descripcion) {
      Alert.alert('Campos incompletos', 'Por favor completa el monto y la descripción.');
      return;
    }
    // Se escribe en la moneda elegida y se guarda en COP. Si el monto venía
    // precargado y no se tocó, se conserva el original exacto.
    const montoCOP = aCOP(monto, { original: transaccionEditar?.monto ?? pagoPrellenado?.monto });
    if (!Number.isFinite(montoCOP) || montoCOP <= 0) {
      Alert.alert('Monto inválido', 'Escribe un monto mayor a cero.');
      return;
    }

    setGuardando(true);
    const categoriaObj = categorias.find((c) => c.id === categoriaId);

    const payload = {
      monto:       montoCOP,
      descripcion,
      tipo,
      fecha:       transaccionEditar?.fecha || fechaLocalHoy(),
      hora:        transaccionEditar?.hora  || horaLocalAhora(),
      categoriaId,
      usuarioId:   USUARIO_ID,
      metodoPago:  cuenta,
      fuente:      cuenta,
      bolsilloId,
      bolsilloNombre: bolsillos.find((b) => b.id === bolsilloId)?.nombre ?? null,
      reciboUri,
    };

    try {
      if (transaccionEditar) {
        await actualizar(transaccionEditar.id, payload, { nombre: categoriaObj?.nombre, icono: categoriaObj?.icono });
        Alert.alert('Listo', 'Transacción actualizada.');
      } else {
        await crear(payload, { nombre: categoriaObj?.nombre, icono: categoriaObj?.icono });
      }
      await actualizarWidgetInmediato();
      navigation.goBack();
    } catch (error) {
      Alert.alert('Error', error.message || 'No se pudo guardar la transacción.');
      console.log(error.message);
      setGuardando(false);
    }
  };

  const categoriaCreada = (nueva) => {
    setCategorias((prev) => [...prev, nueva]);
    setCategoriaId(nueva.id);
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.header, { paddingTop: insets.top + 10, borderColor: theme.border }]}>
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Feather name="arrow-left" size={20} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitulo, { color: theme.textPrimary }]}>
          {transaccionEditar ? 'Editar transacción' : pagoPrellenado ? 'Confirmar pago detectado' : 'Nueva transacción'}
        </Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { backgroundColor: theme.background },
          esTablet && { maxWidth: 600, alignSelf: 'center', width: '100%' },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.tipoRow, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          {['GASTO', 'INGRESO'].map((t) => {
            const activo = tipo === t;
            return (
              <TouchableOpacity
                key={t}
                style={[
                  styles.tipoBtn,
                  activo && { backgroundColor: theme.accentFade, borderColor: theme.accent },
                  !activo && { borderColor: 'transparent' },
                ]}
                onPress={() => setTipo(t)}
                activeOpacity={0.8}
              >
                <Feather
                  name={t === 'GASTO' ? 'arrow-down' : 'arrow-up'}
                  size={16}
                  color={activo ? theme.accent : theme.textSecondary}
                />
                <Text style={[styles.tipoLabel, { color: activo ? theme.accent : theme.textSecondary }]}>
                  {t === 'GASTO' ? 'Gasto' : 'Ingreso'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={[styles.montoCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[styles.montoPrefix, { color: theme.textPrimary }]}>
            {esGasto ? '−' : '+'}{simboloMoneda}
          </Text>
          <TextInput
            style={[styles.montoInput, { color: theme.textPrimary }]}
            keyboardType="numeric"
            // Desde el "+" del widget se abre con el teclado listo para el monto.
            autoFocus={!!route?.params?.rapido && !route?.params?.transaccion}
            value={monto}
            onChangeText={setMonto}
            placeholder="0"
            placeholderTextColor={theme.textMuted}
          />
        </View>

        {impacto && (
          <View style={[styles.impactoBox, {
            backgroundColor: theme.surface,
            borderColor: impacto.limiteNuevo < 0 ? '#e05353' : theme.border,
          }]}>
            <Feather
              name="alert-triangle"
              size={14}
              color={impacto.limiteNuevo < 0 ? '#e05353' : theme.textSecondary}
            />
            <Text style={[styles.impactoTexto, { color: theme.textSecondary }]}>
              Esta compra consumiría aprox. {impacto.diasQueConsume.toFixed(1)} día(s) de tu presupuesto.
              Tu límite diario bajaría de {formatear(impacto.limiteAnterior)} a{' '}
              <Text style={{ fontWeight: '700', color: impacto.limiteNuevo < 0 ? '#e05353' : theme.textPrimary }}>
                {formatear(impacto.limiteNuevo)}
              </Text>.
            </Text>
          </View>
        )}

        <View style={styles.section}>
          <Text style={[styles.label, { color: theme.textSecondary }]}>Descripción</Text>
          <TextInput
            style={[styles.input, {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              color: theme.textPrimary,
            }]}
            value={descripcion}
            onChangeText={setDescripcion}
            placeholder="Ej: Almuerzo, Netflix, Salario…"
            placeholderTextColor={theme.textMuted}
          />
        </View>

        <View style={styles.section}>
          <Text style={[styles.label, { color: theme.textSecondary }]}>Categoría</Text>
          <View style={styles.catGrid}>
            {categorias.map((cat) => {
              const activo = categoriaId === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.catChip,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                    activo && { backgroundColor: theme.accentFade, borderColor: theme.accent },
                  ]}
                  onPress={() => setCategoriaId(cat.id)}
                  activeOpacity={0.8}
                >
                  <Feather name={cat.icono} size={15} color={activo ? theme.accent : theme.textSecondary} />
                  <Text style={[styles.catLabel, {
                    color: activo ? theme.accent : theme.textSecondary,
                    fontWeight: activo ? '700' : '400',
                  }]}>
                    {cat.nombre}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              style={[styles.catChip, styles.catChipNueva, { borderColor: theme.border }]}
              onPress={() => setModalCategoriaVisible(true)}
              activeOpacity={0.8}
            >
              <Feather name="plus" size={15} color={theme.textSecondary} />
              <Text style={[styles.catLabel, { color: theme.textSecondary }]}>Nueva</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.label, { color: theme.textSecondary }]}>Cuenta</Text>
          <View style={styles.catGrid}>
            {CUENTAS.map((c) => {
              const activo = cuenta === c.key;
              return (
                <TouchableOpacity
                  key={c.key}
                  style={[
                    styles.catChip,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                    activo && { backgroundColor: theme.accentFade, borderColor: theme.accent },
                  ]}
                  onPress={() => setCuenta(c.key)}
                  activeOpacity={0.8}
                >
                  <Feather name={c.icono} size={15} color={activo ? theme.accent : theme.textSecondary} />
                  <Text style={[styles.catLabel, {
                    color: activo ? theme.accent : theme.textSecondary,
                    fontWeight: activo ? '700' : '400',
                  }]}>
                    {c.key}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {cuenta === 'Cuenta' && bolsillos.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.label, { color: theme.textSecondary }]}>Bolsillo</Text>
            <View style={styles.catGrid}>
              {bolsillos.map((b) => {
                const activo = bolsilloId === b.id;
                return (
                  <TouchableOpacity
                    key={b.id}
                    style={[
                      styles.catChip,
                      { backgroundColor: theme.surface, borderColor: theme.border },
                      activo && { backgroundColor: theme.accentFade, borderColor: theme.accent },
                    ]}
                    onPress={() => setBolsilloId(activo ? null : b.id)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.catLabel, {
                      color: activo ? theme.accent : theme.textSecondary,
                      fontWeight: activo ? '700' : '400',
                    }]}>
                      {b.nombre}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        <SelectorRecibo uri={reciboUri} onCambiar={setReciboUri} />

        <TouchableOpacity
          style={[styles.guardarBtn, { backgroundColor: theme.accent }, guardando && { opacity: 0.6 }]}
          onPress={guardar}
          activeOpacity={0.85}
          disabled={guardando}
        >
          <Text style={[styles.guardarLabel, { color: theme.background }]}>
            {guardando
              ? 'Guardando…'
              : transaccionEditar
                ? 'Guardar cambios'
                : `Guardar ${esGasto ? 'gasto' : 'ingreso'}`
            }
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <ModalNuevaCategoria
        visible={modalCategoriaVisible}
        onClose={() => setModalCategoriaVisible(false)}
        onCreada={categoriaCreada}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 10, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitulo: { fontSize: 16, fontWeight: '700' },
  scroll: { padding: 20, gap: 20, paddingBottom: 40 },
  tipoRow: {
    flexDirection: 'row', borderRadius: 16, borderWidth: 1,
    overflow: 'hidden', gap: 2, padding: 4,
  },
  tipoBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 12, gap: 8, borderRadius: 12, borderWidth: 1.5,
  },
  tipoLabel: { fontSize: 15, fontWeight: '600' },
  montoCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderRadius: 16, borderWidth: 1, paddingVertical: 20, paddingHorizontal: 24, gap: 4,
  },
  montoPrefix: { fontSize: 36, fontWeight: '700', lineHeight: 48 },
  montoInput:  { fontSize: 48, fontWeight: '800', minWidth: 80, letterSpacing: -1 },
  impactoBox: {
    flexDirection: 'row', gap: 8, alignItems: 'flex-start',
    borderWidth: 1, borderRadius: 12, padding: 12,
  },
  impactoTexto: { flex: 1, fontSize: 12, lineHeight: 17 },
  section: { gap: 10 },
  label: { fontSize: 12, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase' },
  input: { borderWidth: 1, borderRadius: 14, padding: 14, fontSize: 15, letterSpacing: 0.2 },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingVertical: 9, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1.5,
  },
  catChipNueva: { borderStyle: 'dashed' },
  catLabel: { fontSize: 13 },
  guardarBtn: {
    padding: 17, borderRadius: 16, alignItems: 'center', marginTop: 8,
    shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 }, elevation: 8,
  },
  guardarLabel: { fontWeight: '700', fontSize: 16 },
});