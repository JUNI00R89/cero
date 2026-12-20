import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, TextInput, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { formatearDinero } from '../utils/moneda';
import { obtenerMetas, crearMeta, registrarAporte, eliminarMeta } from '../services/metas';
import { calcularAporteRecomendado } from '../services/metasCalculo';
import { sugerirFondoEmergencia, descartarSugerenciaFondo } from '../services/recomendaciones';

// Acepta solo fechas reales en formato AAAA-MM-DD (rechaza 2026-02-31).
function esFechaValida(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [a, m, d] = texto.split('-').map(Number);
  const fecha = new Date(a, m - 1, d);
  return fecha.getFullYear() === a && fecha.getMonth() === m - 1 && fecha.getDate() === d;
}

// En la moneda elegida en Ajustes (ver utils/moneda.js).
const formato = (n) => formatearDinero(n);

function TarjetaMeta({ meta, theme, onAporte, onEliminar }) {
  const { ahorrado, restante, pct, diasRestantes, aporteSemanal } = calcularAporteRecomendado(meta);
  const cumplida = restante <= 0;
  const vencida = !cumplida && diasRestantes === 0;

  return (
    <View style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
          <Feather name={cumplida ? 'check-circle' : 'flag'} size={16} color={theme.textPrimary} />
          <Text style={[styles.titulo, { color: theme.textPrimary }]} numberOfLines={1}>{meta.nombre}</Text>
        </View>
        <TouchableOpacity onPress={onEliminar} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Feather name="trash-2" size={16} color={theme.textMuted} />
        </TouchableOpacity>
      </View>

      <Text style={[styles.monto, { color: theme.textPrimary }]}>
        {formato(ahorrado)}{' '}
        <Text style={{ color: theme.textMuted, fontSize: 14, fontWeight: '500' }}>
          de {formato(Number(meta.montoObjetivo) || 0)}
        </Text>
      </Text>

      <View style={[styles.barraFondo, { backgroundColor: theme.border }]}>
        <View style={[styles.barraFill, { width: `${pct}%`, backgroundColor: theme.accent }]} />
      </View>

      <Text style={[styles.detalle, { color: theme.textSecondary }]}>
        {cumplida
          ? '¡Meta cumplida! 🎉'
          : vencida
            ? `La fecha límite ya pasó. Te faltan ${formato(restante)}.`
            : `Ahorra ${formato(Math.ceil(aporteSemanal))} por semana para llegar a tiempo (${diasRestantes} días restantes)`}
      </Text>

      {!cumplida && (
        <TouchableOpacity
          style={[styles.aporteBtn, { backgroundColor: theme.accent }]}
          onPress={onAporte}
          activeOpacity={0.85}
        >
          <Text style={[styles.aporteBtnTexto, { color: theme.background }]}>＋ Registrar aporte</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// Tarjeta que propone crear el fondo de emergencia con un toque.
function SugerenciaFondo({ sugerencia, theme, onCrear, onDescartar }) {
  const deDonde = sugerencia.fuente === 'fijos'
    ? 'la suma de tus gastos fijos'
    : 'tu gasto promedio de los últimos meses';
  return (
    <View style={[styles.container, { backgroundColor: theme.surface, borderColor: theme.accent }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Feather name="shield" size={16} color={theme.accent} />
        <Text style={[styles.titulo, { color: theme.textPrimary }]}>Sugerencia: fondo de emergencia</Text>
      </View>
      <Text style={[styles.detalle, { color: theme.textSecondary, lineHeight: 17 }]}>
        Un fondo de emergencia te cubre si pierdes ingresos o tienes un imprevisto. Lo recomendable es
        tener {sugerencia.meses} meses de gastos. Según {deDonde} ({formato(sugerencia.gastoMensual)} al mes), serían:
      </Text>
      <Text style={[styles.monto, { color: theme.textPrimary }]}>{formato(sugerencia.monto)}</Text>
      <Text style={[styles.detalle, { color: theme.textSecondary }]}>
        Apartando {formato(Math.ceil(sugerencia.aporteMensual))} al mes lo completas en {sugerencia.plazoMeses} meses.
      </Text>
      <View style={styles.modalBtns}>
        <TouchableOpacity style={[styles.modalBtn, { borderColor: theme.border }]} onPress={onDescartar}>
          <Text style={{ color: theme.textSecondary, fontWeight: '600' }}>Ahora no</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.modalBtn, { backgroundColor: theme.accent, borderColor: theme.accent }]} onPress={onCrear}>
          <Text style={{ color: theme.background, fontWeight: '700' }}>Crear meta</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function MetaAhorro() {
  const { theme, aCOP } = useTheme();
  const [metas, setMetas] = useState([]);
  const [sugerenciaFondo, setSugerenciaFondo] = useState(null);
  const [modalCrear, setModalCrear] = useState(false);
  const [metaAporte, setMetaAporte] = useState(null); // meta a la que se le registra un aporte

  const [nombre, setNombre] = useState('');
  const [montoObjetivo, setMontoObjetivo] = useState('');
  const [fechaLimite, setFechaLimite] = useState('');
  const [aporte, setAporte] = useState('');

  useFocusEffect(
    useCallback(() => {
      obtenerMetas().then(setMetas);
      sugerirFondoEmergencia()
        .then(setSugerenciaFondo)
        .catch((e) => console.log('No se pudo calcular el fondo de emergencia:', e.message));
    }, [])
  );

  const crearFondoEmergencia = async () => {
    if (!sugerenciaFondo) return;
    const lista = await crearMeta({
      nombre: 'Fondo de emergencia',
      montoObjetivo: sugerenciaFondo.monto,
      fechaLimite: sugerenciaFondo.fechaLimite,
      tipo: 'emergencia',
    });
    setMetas(lista);
    setSugerenciaFondo(null);
  };

  const descartarFondo = async () => {
    await descartarSugerenciaFondo();
    setSugerenciaFondo(null);
  };

  const guardarNueva = async () => {
    const numero = aCOP(montoObjetivo); // escrito en la moneda elegida
    if (!nombre.trim() || !numero || numero <= 0) {
      Alert.alert('Campos incompletos', 'Escribe un nombre y un monto objetivo válido.');
      return;
    }
    if (!esFechaValida(fechaLimite.trim())) {
      Alert.alert('Fecha inválida', 'Escribe la fecha límite como AAAA-MM-DD, por ejemplo 2027-06-30.');
      return;
    }
    const lista = await crearMeta({
      nombre: nombre.trim(),
      montoObjetivo: numero,
      fechaLimite: fechaLimite.trim(),
    });
    setMetas(lista);
    setNombre(''); setMontoObjetivo(''); setFechaLimite('');
    setModalCrear(false);
  };

  const guardarAporte = async () => {
    const numero = aCOP(aporte);
    if (isNaN(numero) || numero <= 0 || !metaAporte) return;
    const lista = await registrarAporte(metaAporte.id, numero);
    setMetas(lista);
    setAporte('');
    setMetaAporte(null);
  };

  const borrarMeta = (meta) => {
    Alert.alert('Eliminar meta', `¿Seguro que quieres borrar la meta "${meta.nombre}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive',
        onPress: async () => setMetas(await eliminarMeta(meta.id)),
      },
    ]);
  };

  // Resumen de todas las metas juntas (solo si hay más de una).
  const totales = metas.reduce(
    (acc, m) => {
      const c = calcularAporteRecomendado(m);
      acc.ahorrado += c.ahorrado;
      acc.objetivo += Number(m.montoObjetivo) || 0;
      acc.mensual += c.aporteMensual;
      return acc;
    },
    { ahorrado: 0, objetivo: 0, mensual: 0 }
  );

  const estiloInput = [styles.modalInput, { color: theme.textPrimary, borderColor: theme.border, backgroundColor: theme.background }];

  return (
    <>
      {sugerenciaFondo && (
        <SugerenciaFondo
          sugerencia={sugerenciaFondo}
          theme={theme}
          onCrear={crearFondoEmergencia}
          onDescartar={descartarFondo}
        />
      )}

      {metas.length > 1 && (
        <View style={[styles.resumen, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[styles.resumenEtiqueta, { color: theme.textSecondary }]}>
            {metas.length} metas · ahorrado en total
          </Text>
          <Text style={[styles.monto, { color: theme.textPrimary }]}>
            {formato(totales.ahorrado)}{' '}
            <Text style={{ color: theme.textMuted, fontSize: 14, fontWeight: '500' }}>
              de {formato(totales.objetivo)}
            </Text>
          </Text>
          {totales.mensual > 0 && (
            <Text style={[styles.detalle, { color: theme.textSecondary }]}>
              Entre todas necesitas apartar {formato(Math.ceil(totales.mensual))} al mes
            </Text>
          )}
        </View>
      )}

      {metas.map((meta) => (
        <TarjetaMeta
          key={meta.id}
          meta={meta}
          theme={theme}
          onAporte={() => setMetaAporte(meta)}
          onEliminar={() => borrarMeta(meta)}
        />
      ))}

      <TouchableOpacity
        style={[styles.crearBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
        onPress={() => setModalCrear(true)}
        activeOpacity={0.8}
      >
        <Feather name="plus" size={18} color={theme.textPrimary} />
        <Text style={[styles.crearTexto, { color: theme.textPrimary }]}>
          {metas.length === 0 ? 'Crear meta de ahorro' : 'Nueva meta de ahorro'}
        </Text>
      </TouchableOpacity>

      <Modal visible={modalCrear} transparent animationType="fade" onRequestClose={() => setModalCrear(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.modalTitulo, { color: theme.textPrimary }]}>Nueva meta de ahorro</Text>
            <TextInput
              style={estiloInput}
              placeholder="Nombre (ej: Viaje, Emergencias)"
              placeholderTextColor={theme.textMuted}
              value={nombre}
              onChangeText={setNombre}
            />
            <TextInput
              style={estiloInput}
              placeholder="Monto objetivo"
              placeholderTextColor={theme.textMuted}
              keyboardType="numeric"
              value={montoObjetivo}
              onChangeText={setMontoObjetivo}
            />
            <TextInput
              style={estiloInput}
              placeholder="Fecha límite (AAAA-MM-DD)"
              placeholderTextColor={theme.textMuted}
              value={fechaLimite}
              onChangeText={setFechaLimite}
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={[styles.modalBtn, { borderColor: theme.border }]} onPress={() => setModalCrear(false)}>
                <Text style={{ color: theme.textSecondary, fontWeight: '600' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: theme.accent }]} onPress={guardarNueva}>
                <Text style={{ color: theme.background, fontWeight: '700' }}>Crear</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!metaAporte} transparent animationType="fade" onRequestClose={() => setMetaAporte(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.modalTitulo, { color: theme.textPrimary }]}>
              Aporte a "{metaAporte?.nombre}"
            </Text>
            <TextInput
              style={estiloInput}
              keyboardType="numeric"
              placeholder="Monto"
              placeholderTextColor={theme.textMuted}
              value={aporte}
              onChangeText={setAporte}
              autoFocus
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={[styles.modalBtn, { borderColor: theme.border }]}
                onPress={() => { setMetaAporte(null); setAporte(''); }}
              >
                <Text style={{ color: theme.textSecondary, fontWeight: '600' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: theme.accent }]} onPress={guardarAporte}>
                <Text style={{ color: theme.background, fontWeight: '700' }}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { borderRadius: 16, borderWidth: 1, padding: 16, marginHorizontal: 16, marginTop: 12, gap: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  titulo: { fontSize: 14, fontWeight: '700', flexShrink: 1 },
  monto: { fontSize: 22, fontWeight: '800' },
  barraFondo: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barraFill: { height: 8, borderRadius: 4 },
  detalle: { fontSize: 12 },
  aporteBtn: { paddingVertical: 12, borderRadius: 12, alignItems: 'center', marginTop: 4 },
  aporteBtnTexto: { fontWeight: '700', fontSize: 14 },

  resumen: { borderRadius: 16, borderWidth: 1, padding: 16, marginHorizontal: 16, marginTop: 12, gap: 6 },
  resumenEtiqueta: { fontSize: 12, fontWeight: '600' },

  crearBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: 14, borderWidth: 1, padding: 14,
    marginHorizontal: 16, marginTop: 12, borderStyle: 'dashed',
  },
  crearTexto: { fontSize: 14, fontWeight: '600' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 24 },
  modalBox: { borderRadius: 18, borderWidth: 1, padding: 20, gap: 12 },
  modalTitulo: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  modalInput: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 14 },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 6 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
});
