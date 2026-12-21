import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, TextInput, Alert, ScrollView, Switch } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { obtenerCategorias } from '../services/categorias';
import {
  obtenerGastosFijos, crearGastoFijo, eliminarGastoFijo,
  marcarComoPagado, desmarcarComoPagado, asegurarNotificacionesGastosFijos,
  cambiarAutomatico, registrarGastosFijosAutomaticos,
} from '../services/gastosFijos';

const COLOR_PAGO_ATRASADO = '#ef4444';
const COLOR_SIN_RECIBIR = '#EF9F27';

const CUENTAS_INGRESO = [
  { key: 'Cuenta', icono: 'home' },
  { key: 'Ahorros', icono: 'briefcase' },
  { key: 'Efectivo', icono: 'dollar-sign' },
  { key: 'Transferencia', icono: 'repeat' },
];

// Textos según si la lista es de gastos fijos o de ingresos fijos.
const TEXTOS = {
  GASTO: {
    lista: 'Tus gastos fijos', icono: 'repeat',
    vacio: 'Agrega arriendo, streaming, internet... cosas que pagas todos los meses.',
    hecho: 'Pagado', alDia: 'Todos al día este mes ✓', atrasado: 'Atrasado',
    nuevo: 'Nuevo gasto fijo', ejemplo: 'Nombre (ej: Arriendo, Netflix)',
    autoDesc: 'El día de pago se anota como gasto sin que lo marques.',
    marcar: (n) => `Marcar "${n}" como pagado`,
    eliminar: 'Eliminar gasto fijo',
  },
  INGRESO: {
    lista: 'Tus ingresos fijos', icono: 'trending-up',
    vacio: 'Agrega tu sueldo, la quincena o un arriendo que te pagan: lo que te llega todos los meses.',
    hecho: 'Recibido', alDia: 'Todo recibido este mes ✓', atrasado: 'Sin recibir',
    nuevo: 'Nuevo ingreso fijo', ejemplo: 'Nombre (ej: Sueldo, Quincena)',
    autoDesc: 'El día que te llega se anota como ingreso sin que lo marques.',
    marcar: (n) => `Marcar "${n}" como recibido`,
    eliminar: 'Eliminar ingreso fijo',
  },
};

// `tipo`: 'GASTO' (gastos fijos) o 'INGRESO' (ingresos fijos). Misma lógica;
// cambian los textos y, en ingresos, se elige la cuenta en vez de categoría.
export default function GastosFijos({ tipo = 'GASTO' }) {
  const T = TEXTOS[tipo] ?? TEXTOS.GASTO;
  const esIngreso = tipo === 'INGRESO';
  // Un ingreso que no ha llegado no es una alerta como un pago atrasado.
  const COLOR_ATRASADO = esIngreso ? COLOR_SIN_RECIBIR : COLOR_PAGO_ATRASADO;
  const { theme, formatear, aCOP, montoParaEditar } = useTheme();
  const [gastos, setGastos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [modalCrear, setModalCrear] = useState(false);
  const [procesandoId, setProcesandoId] = useState(null);

  const [nombre, setNombre] = useState('');
  const [monto, setMonto] = useState('');
  const [diaMes, setDiaMes] = useState('');
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState(null);
  const [automatico, setAutomatico] = useState(false);
  const [cuenta, setCuenta] = useState('Cuenta');

  // Modal de confirmación de monto al marcar como pagado — el monto
  // sugerido viene precargado pero es editable (útil para servicios
  // variables como luz o agua, donde el monto cambia cada mes).
  const [modalPago, setModalPago] = useState(false);
  const [gastoAPagar, setGastoAPagar] = useState(null);
  const [montoPago, setMontoPago] = useState('');

  useFocusEffect(
    useCallback(() => {
      obtenerGastosFijos(tipo).then(setGastos);
      obtenerCategorias().then(setCategorias);
      // Silencioso: programa avisos de vencimiento para lo que quedó
      // pendiente sin notificación, sin bloquear la carga de la pantalla.
      asegurarNotificacionesGastosFijos();
    }, [tipo])
  );

  const abrirModalCrear = () => {
    setNombre(''); setMonto(''); setDiaMes(''); setCategoriaSeleccionada(null); setAutomatico(false); setCuenta('Cuenta');
    setModalCrear(true);
  };

  const crear = async () => {
    if (!nombre.trim() || !monto || !diaMes) {
      Alert.alert('Campos incompletos', 'Completa nombre, monto y día del mes.');
      return;
    }
    const montoCOP = aCOP(monto); // escrito en la moneda elegida
    if (!Number.isFinite(montoCOP) || montoCOP <= 0) {
      Alert.alert('Monto inválido', 'Escribe un monto mayor a cero.');
      return;
    }
    const dia = parseInt(diaMes, 10);
    if (!dia || dia < 1 || dia > 28) {
      Alert.alert('Día inválido', 'Usa un día entre 1 y 28 (para que exista en todos los meses).');
      return;
    }
    await crearGastoFijo({
      nombre,
      monto: montoCOP,
      diaMes: dia,
      categoriaNombre: esIngreso ? 'Ingreso' : categoriaSeleccionada?.nombre,
      categoriaIcono: esIngreso ? 'trending-up' : categoriaSeleccionada?.icono,
      automatico,
      tipo,
      cuenta: esIngreso ? cuenta : null,
    });
    if (automatico) await registrarGastosFijosAutomaticos();
    setGastos(await obtenerGastosFijos(tipo));
    setModalCrear(false);
  };

  const iniciarPago = (gasto) => {
    setGastoAPagar(gasto);
    setMontoPago(montoParaEditar(gasto.monto));
    setModalPago(true);
  };

  const confirmarPago = async () => {
    const montoIngresado = aCOP(montoPago, { original: gastoAPagar?.monto });
    if (!montoIngresado || montoIngresado <= 0) {
      Alert.alert('Monto inválido', 'Ingresa un monto válido.');
      return;
    }
    const gasto = gastoAPagar;
    setModalPago(false);
    setProcesandoId(gasto.id);
    try {
      await marcarComoPagado(gasto.id, montoIngresado);
      setGastos(await obtenerGastosFijos(tipo));
    } catch (e) {
      Alert.alert('No se pudo actualizar', e.message);
    } finally {
      setProcesandoId(null);
      setGastoAPagar(null);
    }
  };

  const desmarcar = async (gasto) => {
    setProcesandoId(gasto.id);
    try {
      await desmarcarComoPagado(gasto.id);
      setGastos(await obtenerGastosFijos(tipo));
    } catch (e) {
      Alert.alert('No se pudo actualizar', e.message);
    } finally {
      setProcesandoId(null);
    }
  };

  const alternarPagado = (gasto) => {
    if (procesandoId === gasto.id) return;
    if (gasto.pagadoEsteMes) {
      desmarcar(gasto);
    } else {
      iniciarPago(gasto);
    }
  };

  const alternarAutomatico = async (gasto) => {
    await cambiarAutomatico(gasto.id, !gasto.automatico);
    setGastos(await obtenerGastosFijos(tipo));
  };

  const confirmarEliminar = (gasto) => {
    Alert.alert(T.eliminar, `¿Borrar "${gasto.nombre}"? Esto no borra las transacciones que ya se registraron.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive',
        onPress: async () => {
          await eliminarGastoFijo(gasto.id);
          setGastos(await obtenerGastosFijos(tipo));
        },
      },
    ]);
  };

  const pendientes = gastos.filter((g) => !g.pagadoEsteMes);
  const totalPendiente = pendientes.reduce((acc, g) => acc + Number(g.monto), 0);
  const hayAtrasados = pendientes.some((g) => g.atrasado);

  return (
    <View style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Feather name={T.icono} size={16} color={theme.textSecondary} />
          <Text style={[styles.titulo, { color: theme.textSecondary }]}>{T.lista}</Text>
        </View>
        {/* El título grande ya está en el encabezado de la pantalla. */}
        <TouchableOpacity
          onPress={abrirModalCrear}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: theme.accentFade, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999 }}
        >
          <Feather name="plus" size={14} color={theme.accent} />
          <Text style={{ color: theme.accent, fontSize: 12, fontWeight: '700' }}>Nuevo</Text>
        </TouchableOpacity>
      </View>

      {gastos.length === 0 ? (
        <Text style={[styles.vacio, { color: theme.textMuted }]}>
          {T.vacio}
        </Text>
      ) : (
        <>
          <View style={styles.resumenRow}>
            {hayAtrasados && (
              <Feather name={esIngreso ? 'clock' : 'alert-circle'} size={13} color={COLOR_ATRASADO} style={{ marginRight: 4 }} />
            )}
            <Text style={[styles.resumen, { color: hayAtrasados ? COLOR_ATRASADO : theme.textSecondary }]}>
              {pendientes.length === 0
                ? T.alDia
                : `${pendientes.length} pendiente${pendientes.length > 1 ? 's' : ''} · ${formatear(totalPendiente)}`}
            </Text>
          </View>

          {gastos.map((gasto) => (
            <View key={gasto.id} style={[styles.fila, { borderColor: theme.border }]}>
              <TouchableOpacity
                style={styles.filaInfo}
                onPress={() => alternarPagado(gasto)}
                disabled={procesandoId === gasto.id}
                activeOpacity={0.7}
              >
                <Feather
                  name={gasto.pagadoEsteMes ? 'check-circle' : gasto.atrasado ? (esIngreso ? 'clock' : 'alert-circle') : 'circle'}
                  size={20}
                  color={gasto.pagadoEsteMes ? theme.accent : gasto.atrasado ? COLOR_ATRASADO : theme.textMuted}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.filaNombre, { color: theme.textPrimary }]}>{gasto.nombre}</Text>
                  <Text style={[
                    styles.filaDetalle,
                    { color: gasto.atrasado && !gasto.pagadoEsteMes ? COLOR_ATRASADO : theme.textMuted },
                  ]}>
                    {formatear(gasto.monto)} · día {gasto.diaMes} ·{' '}
                    {gasto.pagadoEsteMes ? T.hecho : gasto.atrasado ? T.atrasado : 'Pendiente'}
                    {esIngreso && gasto.cuenta ? ` · ${gasto.cuenta}` : ''}
                    {gasto.automatico ? ' · Se registra solo' : ''}
                  </Text>
                </View>
              </TouchableOpacity>
              {/* Activa o quita el registro automático de este gasto fijo */}
              <TouchableOpacity
                onPress={() => alternarAutomatico(gasto)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={{ marginRight: 14 }}
              >
                <Feather name="repeat" size={16} color={gasto.automatico ? theme.accent : theme.textMuted} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => confirmarEliminar(gasto)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Feather name="trash-2" size={16} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
          ))}
        </>
      )}

      {/* Modal: crear gasto fijo */}
      <Modal visible={modalCrear} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.modalTitulo, { color: theme.textPrimary }]}>{T.nuevo}</Text>
            <TextInput
              style={[styles.modalInput, { color: theme.textPrimary, borderColor: theme.border, backgroundColor: theme.background }]}
              placeholder={T.ejemplo}
              placeholderTextColor={theme.textMuted}
              value={nombre}
              onChangeText={setNombre}
            />
            <TextInput
              style={[styles.modalInput, { color: theme.textPrimary, borderColor: theme.border, backgroundColor: theme.background }]}
              placeholder="Monto"
              placeholderTextColor={theme.textMuted}
              keyboardType="numeric"
              value={monto}
              onChangeText={setMonto}
            />
            <TextInput
              style={[styles.modalInput, { color: theme.textPrimary, borderColor: theme.border, backgroundColor: theme.background }]}
              placeholder="Día del mes (1-28)"
              placeholderTextColor={theme.textMuted}
              keyboardType="numeric"
              value={diaMes}
              onChangeText={setDiaMes}
            />

            <View style={styles.autoFila}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.textPrimary, fontSize: 14, fontWeight: '600' }}>Registrar solo cada mes</Text>
                <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>
                  {T.autoDesc}
                </Text>
              </View>
              <Switch
                value={automatico}
                onValueChange={setAutomatico}
                trackColor={{ false: theme.border, true: theme.accent }}
                thumbColor={automatico ? theme.background : '#ffffff'}
              />
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 4 }}>
              {/* Ingresos: a qué cuenta llega. Gastos: categoría. */}
              {esIngreso && CUENTAS_INGRESO.map((c) => {
                const activa = cuenta === c.key;
                return (
                  <TouchableOpacity
                    key={c.key}
                    onPress={() => setCuenta(c.key)}
                    style={[
                      styles.chip,
                      { borderColor: theme.border },
                      activa && { backgroundColor: theme.accent, borderColor: theme.accent },
                    ]}
                  >
                    <Feather name={c.icono} size={13} color={activa ? theme.background : theme.textSecondary} />
                    <Text style={{ color: activa ? theme.background : theme.textSecondary, fontSize: 12, fontWeight: '600' }}>
                      {c.key}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              {!esIngreso && categorias.map((cat) => {
                const activa = categoriaSeleccionada?.id === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    onPress={() => setCategoriaSeleccionada(cat)}
                    style={[
                      styles.chip,
                      { borderColor: theme.border },
                      activa && { backgroundColor: theme.accent, borderColor: theme.accent },
                    ]}
                  >
                    <Feather name={cat.icono} size={13} color={activa ? theme.background : theme.textSecondary} />
                    <Text style={{ color: activa ? theme.background : theme.textSecondary, fontSize: 12, fontWeight: '600' }}>
                      {cat.nombre}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={styles.modalBtns}>
              <TouchableOpacity style={[styles.modalBtn, { borderColor: theme.border }]} onPress={() => setModalCrear(false)}>
                <Text style={{ color: theme.textSecondary, fontWeight: '600' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: theme.accent }]} onPress={crear}>
                <Text style={{ color: theme.background, fontWeight: '700' }}>Crear</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal: confirmar monto al pagar */}
      <Modal visible={modalPago} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.modalTitulo, { color: theme.textPrimary }]}>
              {T.marcar(gastoAPagar?.nombre)}
            </Text>
            <Text style={[styles.modalSubtitulo, { color: theme.textMuted }]}>
              Confirma el monto (puede variar respecto al mes pasado)
            </Text>
            <TextInput
              style={[styles.modalInput, { color: theme.textPrimary, borderColor: theme.border, backgroundColor: theme.background }]}
              placeholder="Monto"
              placeholderTextColor={theme.textMuted}
              keyboardType="numeric"
              value={montoPago}
              onChangeText={setMontoPago}
              autoFocus
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={[styles.modalBtn, { borderColor: theme.border }]}
                onPress={() => { setModalPago(false); setGastoAPagar(null); }}
              >
                <Text style={{ color: theme.textSecondary, fontWeight: '600' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: theme.accent }]} onPress={confirmarPago}>
                <Text style={{ color: theme.background, fontWeight: '700' }}>{esIngreso ? 'Confirmar' : 'Confirmar pago'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 20, borderWidth: 0, padding: 16, marginHorizontal: 16, marginTop: 12, gap: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  titulo: { fontSize: 14, fontWeight: '700' },
  vacio: { fontSize: 12, lineHeight: 18 },
  resumenRow: { flexDirection: 'row', alignItems: 'center' },
  resumen: { fontSize: 12, fontWeight: '600' },

  fila: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 10, borderTopWidth: 1, gap: 10,
  },
  filaInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  filaNombre: { fontSize: 14, fontWeight: '600' },
  filaDetalle: { fontSize: 12, marginTop: 2 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 24 },
  modalBox: { borderRadius: 18, borderWidth: 1, padding: 20, gap: 12 },
  modalTitulo: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  modalSubtitulo: { fontSize: 12, marginTop: -8, marginBottom: 4 },
  modalInput: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 14 },
  autoFila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 6 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    borderWidth: 1, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 10,
    marginRight: 8,
  },
});