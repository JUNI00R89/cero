import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput,
  TouchableOpacity, Alert, ActivityIndicator,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { crear } from '../services/offlineTransacciones';
import { fechaLocalHoy, horaLocalAhora } from '../utils/fechas';
import { sincronizarRecordatorioGasto } from '../services/notificaciones';
import { revisarPresupuestos } from '../services/avisosPresupuesto';
import { leerNumero } from '../utils/moneda';

const USUARIO_ID = 1;

// Palabras clave para detectar categoría automáticamente
const PALABRAS_CATEGORIA = {
  1: ['comida','almuerzo','desayuno','cena','restaurante','cafe','café','pizza','hamburguesa','sushi','domicilio','delivery','mercado','supermercado'],
  2: ['taxi','uber','bus','metro','transporte','gasolina','parqueadero','peaje','moto','bicicleta','didi','gasolina','combustible'],
  3: ['cine','netflix','spotify','juego','partido','concierto','bar','discoteca','club','entretenimiento','pelicula','pelicula'],
  4: ['farmacia','médico','medico','doctor','salud','medicina','hospital','clinica','consulta','droga','droguería'],
  5: ['arriendo','servicios','agua','luz','gas','internet','hogar','casa','apartamento','droguería','drogas'],
};

// Detecta categoría por palabras clave
function detectarCategoria(texto) {
  const lower = texto.toLowerCase();
  for (const [idStr, palabras] of Object.entries(PALABRAS_CATEGORIA)) {
    if (palabras.some((p) => lower.includes(p))) return parseInt(idStr);
  }
  return 6; // Otro
}

// Detecta si es INGRESO por palabras clave
function detectarTipo(texto) {
  const lower = texto.toLowerCase();
  const ingresos = ['salario','sueldo','pago','ingreso','venta','transferencia','cobro','consignacion','consignación'];
  if (ingresos.some((p) => lower.includes(p))) return 'INGRESO';
  return 'GASTO';
}

// Lee un monto de una palabra: "2000", "1.500", "20k", "2,5k", "1m",
// "15mil". Devuelve null si la palabra no es un monto.
export function leerMontoPalabra(palabra) {
  const m = /^\$?(\d[\d.,]*)(k|mil|m)?$/i.exec(palabra);
  if (!m) return null;
  const n = leerNumero(m[1]);
  if (!Number.isFinite(n)) return null;
  const sufijo = (m[2] || '').toLowerCase();
  const factor = sufijo === 'k' || sufijo === 'mil' ? 1000 : sufijo === 'm' ? 1000000 : 1;
  return Math.round(n * factor * 100) / 100;
}

// Parsea "2000 taxi", "taxi 2000", "20k taxi", "20.000 almuerzo", "1.500 pan"
export function parsearEntrada(texto) {
  const partes = texto.trim().split(/\s+/);
  if (partes.length < 2) return null;

  let monto = null;
  let descPartes = [];

  for (let i = 0; i < partes.length; i++) {
    const num = monto === null ? leerMontoPalabra(partes[i]) : null;
    if (num !== null) {
      monto = num;
    } else {
      descPartes.push(partes[i]);
    }
  }

  if (!monto || descPartes.length === 0) return null;
  const descripcion = descPartes.join(' ');

  return {
    monto,
    descripcion: descripcion.charAt(0).toUpperCase() + descripcion.slice(1),
    categoriaId: detectarCategoria(descripcion),
    tipo: detectarTipo(descripcion),
  };
}

const NOMBRES_CAT = { 1:'Comida', 2:'Transporte', 3:'Entretenimiento', 4:'Salud', 5:'Hogar', 6:'Otro' };

export default function EntradaRapida({ onGuardado }) {
  const { theme, formatear, aCOP } = useTheme();
  const [texto, setTexto] = useState('');
  const [vista, setVista] = useState(null);  // preview antes de guardar
  const [guardando, setGuardando] = useState(false);

  const analizar = () => {
    if (!texto.trim()) return;
    const resultado = parsearEntrada(texto);
    if (!resultado) {
      Alert.alert(
        'No entendí',
        'Escribe primero el monto y luego la descripción (o al revés). Ejemplo: "2000 taxi" o "almuerzo 15000"'
      );
      return;
    }
    // El número se escribe en la moneda elegida; se guarda en COP.
    setVista({ ...resultado, monto: aCOP(String(resultado.monto)) });
  };

  const guardar = async () => {
    if (!vista || guardando) return;
    setGuardando(true);
    try {
      await crear({
        monto:       vista.monto,
        descripcion: vista.descripcion,
        tipo:        vista.tipo,
        fecha:       fechaLocalHoy(),
        hora:        horaLocalAhora(),
        categoriaId: vista.categoriaId,
        usuarioId:   USUARIO_ID,
        metodoPago:  'Efectivo',
        fuente:      vista.tipo === 'INGRESO' ? 'Otro' : null,
      }, { nombre: NOMBRES_CAT[vista.categoriaId] });

      setTexto('');
      setVista(null);
      onGuardado?.();
      sincronizarRecordatorioGasto();
      revisarPresupuestos();
    } catch (e) {
      Alert.alert('Error', 'No se pudo guardar. Verifica tu conexión.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <View style={[styles.wrap, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.inputRow}>
        <Feather name="edit-3" size={15} color={theme.textMuted} />
        <TextInput
          style={[styles.input, { color: theme.textPrimary }]}
          value={texto}
          onChangeText={(t) => { setTexto(t); setVista(null); }}
          placeholder='Ej: "2000 taxi" o "almuerzo 15000"'
          placeholderTextColor={theme.textMuted}
          onSubmitEditing={analizar}
          returnKeyType="done"
        />
        {texto.length > 0 && (
          <TouchableOpacity
            onPress={() => { setTexto(''); setVista(null); }}
            hitSlop={{ top:8, bottom:8, left:8, right:8 }}
          >
            <Feather name="x" size={16} color={theme.textMuted} />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[styles.analizarBtn, { backgroundColor: theme.accent }]}
          onPress={analizar}
        >
          <Feather name="zap" size={16} color={theme.background} />
        </TouchableOpacity>
      </View>

      {/* Vista previa */}
      {vista && (
        <View style={[styles.preview, { backgroundColor: theme.background, borderColor: theme.border }]}>
          <View style={styles.previewFila}>
            <Feather name={vista.tipo === 'GASTO' ? 'arrow-down' : 'arrow-up'} size={14} color={theme.textPrimary} />
            <Text style={[styles.previewTipo, { color: theme.textSecondary }]}>{vista.tipo}</Text>
            <Text style={[styles.previewMonto, { color: theme.textPrimary }]}>
              {formatear(vista.monto)}
            </Text>
          </View>
          <View style={styles.previewFila}>
            <Feather name="tag" size={14} color={theme.textMuted} />
            <Text style={[styles.previewDesc, { color: theme.textPrimary }]}>{vista.descripcion}</Text>
            <Text style={[styles.previewCat, { color: theme.textSecondary }]}>
              {NOMBRES_CAT[vista.categoriaId]}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.guardarBtn, { backgroundColor: theme.accent }, guardando && { opacity: 0.6 }]}
            onPress={guardar}
            disabled={guardando}
          >
            {guardando
              ? <ActivityIndicator color={theme.background} size="small" />
              : <><Feather name="check" size={16} color={theme.background} />
                  <Text style={[styles.guardarLabel, { color: theme.background }]}>Confirmar y guardar</Text></>
            }
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Entrada rápida en una sola línea, más delgada que antes.
  wrap: { borderRadius: 18, borderWidth: 0, padding: 6, paddingLeft: 14, gap: 8, marginHorizontal: 16, marginTop: 10 },

  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, fontSize: 15 },
  analizarBtn: {
    width: 38, height: 38, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },

  preview: { borderRadius: 12, borderWidth: 1, padding: 12, gap: 8, marginLeft: -8, marginBottom: 2 },
  previewFila: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  previewTipo: { fontSize: 12, fontWeight: '600' },
  previewMonto: { fontSize: 18, fontWeight: '800', flex: 1 },
  previewDesc: { fontSize: 14, fontWeight: '600', flex: 1 },
  previewCat: { fontSize: 12 },

  guardarBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 12, borderRadius: 10, marginTop: 4,
  },
  guardarLabel: { fontWeight: '700', fontSize: 14 },
});