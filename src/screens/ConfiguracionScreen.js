import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, Switch, Alert, TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme, COLORES_ACENTO } from '../context/ThemeContext';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import { exportarTransaccionesCSV } from '../utils/exportar';
import { listar } from '../services/offlineTransacciones';
import { exportarTransaccionesPDF } from '../utils/exportarPdf';
import { obtenerPresupuestos, guardarPresupuesto } from '../services/presupuestos';
import { restablecerDatosLocales } from '../services/restablecer';
import ConfigBloqueo from '../components/ConfigBloqueo';
import { MONEDAS, obtenerTasas } from '../services/tasasCambio';
import ConfigDatosPago from '../components/ConfigDatosPago';
import { STORAGE_KEYS } from '../constants/storageKeys';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { activarDetectorPagos, desactivarDetectorPagos } from '../services/notificacionesPago';
import { activarNotificacionPermanente, desactivarNotificacionPermanente, estaActivaNotificacionPermanente } from '../services/notificaciones';
import { generarBackup, leerBackupDesdeArchivo, restaurarBackup } from '../services/backup';



const USUARIO_ID = 1;
const CATEGORIAS_PRESUPUESTO = ['Comida', 'Transporte', 'Entretenimiento', 'Salud', 'Hogar', 'Otro'];

export default function ConfiguracionScreen({ navigation }) {
  const { theme, modo, toggleModo, colorKey, setColorKey, moneda, setMoneda } = useTheme();
  const { esTablet } = useResponsiveLayout();
  const insets = useSafeAreaInsets();

  const [presupuestos, setPresupuestos] = useState({});
  const [editando, setEditando] = useState(null);
  const [valorTemp, setValorTemp] = useState('');
  const [tasas, setTasas] = useState(null);
  const [detectorActivo, setDetectorActivo] = useState(false);
  const [notifPermanenteActiva, setNotifPermanenteActiva] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEYS.DETECTOR_PAGOS_ACTIVO).then((v) => {
      setDetectorActivo(v === 'true');
    });
  }, []);

  useEffect(() => {
    estaActivaNotificacionPermanente().then(setNotifPermanenteActiva);
  }, []);

  const cambiarDetectorPagos = async (valor) => {
    setDetectorActivo(valor);
    try {
      if (valor) {
        await activarDetectorPagos();
        Alert.alert(
          'Un paso más',
          'Se abrió (o se va a abrir) Ajustes de Android. Busca "Wallet" en la lista de Acceso a notificaciones y actívalo ahí también.'
        );
      } else {
        await desactivarDetectorPagos();
      }
    } catch (e) {
      setDetectorActivo(!valor);
      Alert.alert('No se pudo activar', 'Revisa que la app tenga la última actualización instalada. ' + e.message);
    }
  };

  const cambiarNotifPermanente = async (valor) => {
    if (valor) {
      const ok = await activarNotificacionPermanente();
      setNotifPermanenteActiva(ok);
      if (!ok) {
        Alert.alert('Permiso necesario', 'Activa las notificaciones para Cero en los ajustes del sistema.');
      }
    } else {
      await desactivarNotificacionPermanente();
      setNotifPermanenteActiva(false);
    }
  };

  useEffect(() => {
    obtenerPresupuestos().then(setPresupuestos);
  }, []);

  useEffect(() => {
    obtenerTasas().then(setTasas);
  }, []);

  const abrirEdicion = (categoria) => {
    setEditando(categoria);
    setValorTemp(presupuestos[categoria] ? String(presupuestos[categoria]) : '');
  };

  const guardarEdicion = async () => {
    const numero = parseFloat(valorTemp);
    if (!isNaN(numero) && numero > 0) {
      const nuevos = await guardarPresupuesto(editando, numero);
      setPresupuestos(nuevos);
    }
    setEditando(null);
  };

  const exportar = async () => {
    try {
      const res = await listar(USUARIO_ID);
      if (res.data.length === 0) {
        Alert.alert('Sin datos', 'No hay transacciones para exportar.');
        return;
      }
      await exportarTransaccionesCSV(res.data);
    } catch (error) {
      Alert.alert('Error', 'No se pudo exportar el archivo.');
      console.log(error.message);
    }
  };

  const exportarPdf = async () => {
    try {
      const res = await listar(USUARIO_ID);
      if (res.data.length === 0) {
        Alert.alert('Sin datos', 'No hay transacciones para exportar.');
        return;
      }
      await exportarTransaccionesPDF(res.data);
    } catch (error) {
      Alert.alert('Error', 'No se pudo generar el PDF.');
      console.log(error.message);
    }
  };


const exportarBackup = async () => {
  try {
    const { cantidadTransacciones } = await generarBackup();
    Alert.alert('Listo', `Copia generada con ${cantidadTransacciones} transacciones. Guárdala en un lugar seguro (Drive, correo, etc.).`);
  } catch (error) {
    Alert.alert('Error', error.message || 'No se pudo generar la copia de seguridad.');
  }
};

const restaurarDesdeArchivo = async () => {
  try {
    const backup = await leerBackupDesdeArchivo();
    if (!backup) return; // el usuario canceló el selector

    Alert.alert(
      'Restaurar copia de seguridad',
      `Este archivo tiene ${backup.transacciones.length} transacciones, generado el ${new Date(backup.generadoEn).toLocaleDateString('es-CO')}.\n\nEsto reemplazará TODOS tus datos actuales por los de esta copia. Esta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Restaurar',
          style: 'destructive',
          onPress: async () => {
            try {
              await restaurarBackup(backup);
              Alert.alert('Listo', 'Datos restaurados. Cierra y vuelve a abrir la app para verlos reflejados en todas las pantallas.');
            } catch (error) {
              Alert.alert('Error', error.message || 'No se pudo restaurar la copia de seguridad.');
            }
          },
        },
      ]
    );
  } catch (error) {
    Alert.alert('Error', error.message || 'No se pudo leer el archivo seleccionado.');
  }
};
















  const confirmarRestablecer = () => {
    Alert.alert(
      'Restablecer todos los datos',
      'Esto borrará tus transacciones, recordatorios, presupuestos, meta de ahorro, deudas y datos de cobro guardados en este celular. Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Continuar', style: 'destructive', onPress: confirmarRestablecerFinal },
      ]
    );
  };

  const confirmarRestablecerFinal = () => {
    Alert.alert(
      '¿Estás completamente seguro?',
      'Vas a perder todo lo guardado localmente. Si tienes transacciones sin sincronizar, también se perderán.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, borrar todo',
          style: 'destructive',
          onPress: async () => {
            try {
              await restablecerDatosLocales();
              setPresupuestos({});
              Alert.alert('Listo', 'Todos los datos locales fueron eliminados. Cierra y vuelve a abrir la app.');
            } catch (error) {
              Alert.alert('Error', 'No se pudo restablecer los datos.');
              console.log(error.message);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <View style={[styles.header, { paddingTop: insets.top + 10, borderColor: theme.border }]}>
        <Text style={[styles.headerTitulo, { color: theme.textPrimary }]}>Ajustes</Text>
      </View>

      <ScrollView
        style={{ flex: 1, backgroundColor: theme.background }}
        contentContainerStyle={[
          styles.scroll,
          { backgroundColor: theme.background },
          esTablet && { maxWidth: 600, alignSelf: 'center', width: '100%' },
        ]}
      >
      {/* Modo oscuro */}
      <View style={[styles.seccion, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.seccionLabel, { color: theme.textSecondary }]}>APARIENCIA</Text>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.seccionTitulo, { color: theme.textPrimary }]}>Modo oscuro</Text>
            <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>
              {modo === 'dark' ? 'Activado' : 'Desactivado'}
            </Text>
          </View>
          <Switch
            value={modo === 'dark'}
            onValueChange={toggleModo}
            trackColor={{ false: '#c4c4c4', true: '#444' }}
            thumbColor={theme.accent}
          />
        </View>
      </View>

      <ConfigBloqueo />
      <ConfigDatosPago />

      {/* Detector de pagos por notificación */}
      <View style={[styles.seccion, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.seccionLabel, { color: theme.textSecondary }]}>DETECTOR DE PAGOS</Text>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.seccionTitulo, { color: theme.textPrimary }]}>Detectar pagos automáticamente</Text>
            <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>
              Lee notificaciones de Bancolombia, Nequi y Daviplata para sugerirte registrar el pago. Nunca guarda nada sin que lo confirmes.
            </Text>
          </View>
          <Switch
            value={detectorActivo}
            onValueChange={cambiarDetectorPagos}
            trackColor={{ false: '#c4c4c4', true: '#444' }}
            thumbColor={theme.accent}
          />
        </View>
      </View>

      {/* Notificación permanente de gastado hoy */}
      <View style={[styles.seccion, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.seccionLabel, { color: theme.textSecondary }]}>NOTIFICACIÓN PERMANENTE</Text>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.seccionTitulo, { color: theme.textPrimary }]}>Mostrar "Gastado hoy" fija</Text>
            <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>
              Deja un aviso fijo en la barra de notificaciones con el total gastado hoy. Se actualiza sola.
            </Text>
          </View>
          <Switch
            value={notifPermanenteActiva}
            onValueChange={cambiarNotifPermanente}
            trackColor={{ false: '#c4c4c4', true: '#444' }}
            thumbColor={theme.accent}
          />
        </View>
      </View>

      {/* Selector de color de acento */}
      <View style={[styles.seccion, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.seccionLabel, { color: theme.textSecondary }]}>COLOR DE ACENTO</Text>
        <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>
          Personaliza el color principal de la app
        </Text>
        <View style={styles.coloresGrid}>
          {COLORES_ACENTO.map(color => {
            const activo = colorKey === color.key;
            const colorMuestra = modo === 'dark' ? color.dark : color.light;
            return (
              <TouchableOpacity
                key={color.key}
                onPress={() => setColorKey(color.key)}
                style={styles.colorItem}
                activeOpacity={0.8}
              >
                <View style={[
                  styles.colorCirculo,
                  { backgroundColor: colorMuestra },
                  activo && styles.colorCirculoActivo,
                  color.key === 'blanco' && {
                    borderWidth: 1,
                    borderColor: theme.border,
                  },
                ]}>
                  {activo && (
                    <Feather
                      name="check"
                      size={16}
                      color={color.key === 'blanco'
                        ? (modo === 'dark' ? '#000' : '#fff')
                        : '#fff'}
                    />
                  )}
                </View>
                <Text style={[styles.colorLabel, {
                  color: activo ? theme.accent : theme.textMuted,
                  fontWeight: activo ? '700' : '400',
                }]}>
                  {color.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Presupuestos por categoría */}
      <View style={[styles.seccion, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.seccionLabel, { color: theme.textSecondary }]}>PRESUPUESTOS</Text>
        <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>
          Define un límite mensual por categoría
        </Text>
        {CATEGORIAS_PRESUPUESTO.map((cat) => (
          <View key={cat} style={styles.presRow}>
            <Text style={[styles.presCategoria, { color: theme.textPrimary }]}>{cat}</Text>
            {editando === cat ? (
              <TextInput
                style={[styles.presInput, { color: theme.textPrimary, borderColor: theme.accent }]}
                keyboardType="numeric"
                value={valorTemp}
                onChangeText={setValorTemp}
                onBlur={guardarEdicion}
                autoFocus
                placeholder="0"
                placeholderTextColor={theme.textMuted}
              />
            ) : (
              <TouchableOpacity onPress={() => abrirEdicion(cat)}>
                <Text style={[styles.presValor, { color: presupuestos[cat] ? theme.textPrimary : theme.textMuted }]}>
                  {presupuestos[cat] ? `$${presupuestos[cat].toLocaleString('es-CO')}` : 'Sin límite'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
      </View>

      {/* Moneda de visualización */}
      <View style={[styles.seccion, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.seccionLabel, { color: theme.textSecondary }]}>MONEDA</Text>
        <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>
          Visualiza todos los montos en esta moneda
        </Text>
        <View style={styles.monedasGrid}>
          {MONEDAS.map((m) => {
            const activo = moneda === m.key;
            return (
              <TouchableOpacity
                key={m.key}
                onPress={() => setMoneda(m.key)}
                style={[
                  styles.monedaChip,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                  activo && { backgroundColor: theme.accentFade, borderColor: theme.accent },
                ]}
                activeOpacity={0.8}
              >
                <Text style={[styles.monedaSimbolo, { color: activo ? theme.accent : theme.textSecondary }]}>
                  {m.simbolo}
                </Text>
                <Text style={[styles.monedaLabel, {
                  color: activo ? theme.accent : theme.textSecondary,
                  fontWeight: activo ? '700' : '400',
                }]}>
                  {m.key}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {tasas && (
          <Text style={[styles.seccionDesc, { color: theme.textMuted, marginTop: 8 }]}>
            Tasas actualizadas hoy
          </Text>
        )}
      </View>

      {/* Exportar datos */}
      <View style={[styles.seccion, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.seccionLabel, { color: theme.textSecondary }]}>DATOS</Text>

        <TouchableOpacity
          style={[styles.exportBtn, { borderColor: theme.border }]}
          onPress={exportar}
          activeOpacity={0.8}
        >
          <Feather name="download" size={18} color={theme.textPrimary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.seccionTitulo, { color: theme.textPrimary }]}>Exportar transacciones</Text>
            <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>Descarga un archivo CSV con todo tu historial</Text>
          </View>
          <Feather name="chevron-right" size={18} color={theme.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.exportBtn, { borderColor: theme.border, marginTop: 8 }]}
          onPress={exportarPdf}
          activeOpacity={0.8}
        >
          <Feather name="file-text" size={18} color={theme.textPrimary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.seccionTitulo, { color: theme.textPrimary }]}>Exportar como PDF</Text>
            <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>Genera un reporte con resumen y tabla de movimientos</Text>
          </View>
          <Feather name="chevron-right" size={18} color={theme.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.exportBtn, { borderColor: theme.border, marginTop: 8 }]}
          onPress={() => navigation.navigate('Almacenamiento')}
          activeOpacity={0.8}
        >
          <Feather name="hard-drive" size={18} color={theme.textPrimary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.seccionTitulo, { color: theme.textPrimary }]}>Uso de almacenamiento</Text>
            <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>Ve cuántos datos guarda la app en tu celular</Text>
          </View>
          <Feather name="chevron-right" size={18} color={theme.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.exportBtn, { borderColor: theme.border, marginTop: 8 }]}
          onPress={() => navigation.navigate('Bolsillos')}
          activeOpacity={0.8}
        >
          <Feather name="package" size={18} color={theme.textPrimary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.seccionTitulo, { color: theme.textPrimary }]}>Bolsillos</Text>
            <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>Sub-cuentas dentro de "Cuenta", con saldo editable</Text>
          </View>
          <Feather name="chevron-right" size={18} color={theme.textMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.exportBtn, { borderColor: theme.border, marginTop: 8 }]}
          onPress={() => navigation.navigate('Tutorial')}
          activeOpacity={0.8}
        >
          <Feather name="help-circle" size={18} color={theme.textPrimary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.seccionTitulo, { color: theme.textPrimary }]}>Ver tutorial de nuevo</Text>
            <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>Repasa las funciones principales de la app</Text>
          </View>
          <Feather name="chevron-right" size={18} color={theme.textMuted} />
        </TouchableOpacity>
      </View>

      {/* Previsualización */}
      <View style={[styles.seccion, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.seccionLabel, { color: theme.textSecondary }]}>PREVISUALIZACIÓN</Text>
        <View style={[styles.preview, { backgroundColor: theme.background, borderColor: theme.border }]}>
          <View style={styles.previewRow}>
            <Text style={[styles.previewLabel, { color: theme.textSecondary }]}>Balance total</Text>
            <Text style={[styles.previewValue, { color: theme.accent }]}>+$2,400.00</Text>
          </View>
          <View style={[styles.previewBar, { backgroundColor: theme.border }]}>
            <View style={[styles.previewFill, { backgroundColor: theme.accent, width: '68%' }]} />
          </View>
          <View style={styles.previewBtns}>
            <View style={[styles.previewTag, { backgroundColor: theme.accent + '22', borderColor: theme.accent }]}>
              <Text style={[styles.previewTagText, { color: theme.accent }]}>Gastos</Text>
            </View>
            <View style={[styles.previewTag, { backgroundColor: theme.border }]}>
              <Text style={[styles.previewTagText, { color: theme.textSecondary }]}>Ingresos</Text>
            </View>
          </View>
          <TouchableOpacity style={[styles.previewBtn, { backgroundColor: theme.accent }]}>
            <Text style={[styles.previewBtnText, { color: theme.background }]}>＋ Agregar transacción</Text>
          </TouchableOpacity>
        </View>
      </View>



{/* Copia de seguridad */}
<View style={[styles.seccion, { backgroundColor: theme.surface, borderColor: theme.border }]}>
  <Text style={[styles.seccionLabel, { color: theme.textSecondary }]}>COPIA DE SEGURIDAD</Text>
  <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>
    Todos tus datos viven solo en este celular. Sin una copia, perderlo, dañarlo o resetearlo de fábrica borra todo tu historial para siempre. El archivo incluye tus transacciones y datos de cobro sin cifrar — guárdalo en un lugar de confianza.
  </Text>

  <TouchableOpacity
    style={[styles.exportBtn, { borderColor: theme.border }]}
    onPress={exportarBackup}
    activeOpacity={0.8}
  >
    <Feather name="upload-cloud" size={18} color={theme.textPrimary} />
    <View style={{ flex: 1 }}>
      <Text style={[styles.seccionTitulo, { color: theme.textPrimary }]}>Generar copia de seguridad</Text>
      <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>Crea un archivo con todos tus datos para guardarlo donde quieras</Text>
    </View>
    <Feather name="chevron-right" size={18} color={theme.textMuted} />
  </TouchableOpacity>

  <TouchableOpacity
    style={[styles.exportBtn, { borderColor: theme.border, marginTop: 8 }]}
    onPress={restaurarDesdeArchivo}
    activeOpacity={0.8}
  >
    <Feather name="download-cloud" size={18} color={theme.textPrimary} />
    <View style={{ flex: 1 }}>
      <Text style={[styles.seccionTitulo, { color: theme.textPrimary }]}>Restaurar desde copia</Text>
      <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>Reemplaza tus datos actuales por los de un archivo de backup</Text>
    </View>
    <Feather name="chevron-right" size={18} color={theme.textMuted} />
  </TouchableOpacity>
</View>












      {/* Zona de peligro */}
      <View style={[styles.seccion, styles.seccionPeligro, { backgroundColor: theme.surface, borderColor: theme.textPrimary }]}>
        <Text style={[styles.seccionLabel, { color: theme.textSecondary }]}>ZONA DE PELIGRO</Text>
        <TouchableOpacity
          style={[styles.resetBtn, { borderColor: theme.textPrimary }]}
          onPress={confirmarRestablecer}
          activeOpacity={0.8}
        >
          <Feather name="alert-triangle" size={18} color={theme.textPrimary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.seccionTitulo, { color: theme.textPrimary }]}>Restablecer todos los datos</Text>
            <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>
              Borra transacciones en caché, recordatorios, presupuestos y meta de ahorro guardados en este celular
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Acerca de */}
      <View style={[styles.seccion, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.seccionLabel, { color: theme.textSecondary }]}>ACERCA DE</Text>
        <Text style={[styles.seccionTitulo, { color: theme.textPrimary }]}>Cero-Wallet App</Text>
        <Text style={[styles.seccionDesc, { color: theme.textMuted }]}>
          Versión 1.2.0 · Gestión de gastos personales - Frank junior B.M - Version-Ceroapp
        </Text>
      </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1,
  },
  headerTitulo: { fontSize: 20, fontWeight: '800' },
  scroll: { padding: 16, gap: 12, paddingBottom: 40 },

  seccion: { borderRadius: 18, borderWidth: 1, padding: 18, gap: 12 },
  seccionPeligro: { borderWidth: 1.5 },
  seccionLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },
  seccionTitulo: { fontSize: 17, fontWeight: '700' },
  seccionDesc: { fontSize: 13, lineHeight: 18 },

  resetBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderRadius: 12, padding: 14,
  },

  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },

  coloresGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginTop: 4,
  },
  colorItem: { alignItems: 'center', gap: 6 },
  colorCirculo: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  colorCirculoActivo: {
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  colorLabel: { fontSize: 11 },

  presRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  presCategoria: { fontSize: 14, fontWeight: '500' },
  presValor: { fontSize: 14, fontWeight: '700' },
  presInput: { fontSize: 14, fontWeight: '700', borderBottomWidth: 1, minWidth: 90, textAlign: 'right', padding: 2 },

  exportBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderWidth: 1, borderRadius: 12, padding: 14,
  },

  preview: { borderRadius: 12, borderWidth: 1, padding: 14, gap: 12 },
  previewRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  previewLabel: { fontSize: 12 },
  previewValue: { fontSize: 20, fontWeight: '800' },
  previewBar: { height: 6, borderRadius: 3, overflow: 'hidden' },
  previewFill: { height: 6, borderRadius: 3 },
  previewBtns: { flexDirection: 'row', gap: 8 },
  previewTag: {
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 20, borderWidth: 1,
  },
  previewTagText: { fontSize: 12, fontWeight: '600' },
  previewBtn: { paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  previewBtnText: { fontWeight: '700', fontSize: 13 },

  monedasGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  monedaChip: {
    flexDirection: 'column', alignItems: 'center', gap: 4,
    paddingVertical: 10, paddingHorizontal: 12,
    borderRadius: 12, borderWidth: 1,
  },
  monedaSimbolo: { fontSize: 20, fontWeight: '700' },
  monedaLabel: { fontSize: 11 },
});