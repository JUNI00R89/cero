import React, { useState, useEffect } from 'react';
import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  AppState, View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform, Easing,
} from 'react-native';
import BarraNavegacion from './src/components/BarraNavegacion';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TodasTransaccionesScreen from './src/screens/TodasTransaccionesScreen';

import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { tieneBloqueoActivo } from './src/services/bloqueo';
import { pedirPermisoNotificaciones, actualizarNotificacionPermanente, estaActivaNotificacionPermanente, sincronizarRecordatorioGasto } from './src/services/notificaciones';
import { revisarPresupuestos } from './src/services/avisosPresupuesto';
import { calcularDatosWidget } from './src/utils/widgetData';
import { ESQUEMA_PROPIO } from './src/utils/enlaces';
import { registrarGastosFijosAutomaticos } from './src/services/gastosFijos';
import { STORAGE_KEYS } from './src/constants/storageKeys';

import HomeScreen from './src/screens/HomeScreen';
import AgregarTransaccionScreen from './src/screens/AgregarTransaccionScreen';
import CalendarioScreen from './src/screens/CalendarioScreen';
import ConfiguracionScreen from './src/screens/ConfiguracionScreen';
import MetaAhorroScreen from './src/screens/MetaAhorroScreen';
import ConversorScreen from './src/screens/ConversorScreen';
import BloqueoScreen from './src/screens/BloqueoScreen';
import DeudasScreen from './src/screens/DeudasScreen';
import AlmacenamientoScreen from './src/screens/AlmacenamientoScreen';
import { refrescarWidgets } from './src/widgets/renderizarWidgets';
import OnboardingScreen from './src/screens/OnboardingScreen';
import BolsillosScreen from './src/screens/BolsillosScreen';
import SeccionScreen from './src/screens/SeccionScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function HomeTabs() {
  const { theme } = useTheme();

  return (
    <Tab.Navigator
      tabBar={(props) => <BarraNavegacion {...props} />}
      screenOptions={{
        headerShown: false,
        // Fondo fijo en cada vista: sin él, al cambiar de pestaña se ve el
        // fondo blanco de la ventana de Android (el "destello").
        sceneStyle: { backgroundColor: theme.background },
        // La vista nueva entra desvaneciéndose y deslizándose un poco desde
        // el lado de su pestaña; la anterior sale hacia el lado contrario.
        transitionSpec: {
          animation: 'timing',
          config: { duration: 240, easing: Easing.out(Easing.cubic) },
        },
        sceneStyleInterpolator: ({ current }) => ({
          sceneStyle: {
            opacity: current.progress.interpolate({
              inputRange: [-1, -0.5, 0, 0.5, 1],
              outputRange: [0, 0, 1, 0, 0],
            }),
            transform: [{
              translateX: current.progress.interpolate({
                inputRange: [-1, 0, 1],
                outputRange: [-40, 0, 40],
              }),
            }],
          },
        }),
      }}
    >
      <Tab.Screen name="Inicio" component={HomeScreen} />
      <Tab.Screen name="Calendario" component={CalendarioScreen} />
      <Tab.Screen name="Metas" component={MetaAhorroScreen} />
      <Tab.Screen
        name="Configuracion"
        component={ConfiguracionScreen}
        options={{ tabBarLabel: 'Ajustes' }}
      />
    </Tab.Navigator>
  );
}

const linking = {
  // 'cero://' es el esquema registrado en Android (app.json); 'wallet://' se
  // mantiene para widgets ya colocados con la versión anterior.
  prefixes: [ESQUEMA_PROPIO, 'cero://', 'wallet://'],
  config: {
    screens: {
      // Cada pestaña tiene su enlace: cero://inicio, cero://calendario…
      HomeTabs: {
        screens: {
          Inicio: 'inicio',
          Calendario: 'calendario',
          Metas: 'metas',
          Configuracion: 'ajustes',
        },
      },
      Seccion: 'seccion/:seccion',
      Bolsillos: 'bolsillos',
      AgregarTransaccion: 'agregar',
      TodasTransacciones: 'transacciones',
      Conversor: 'conversor',
      Deudas: 'deudas',
      Almacenamiento: 'almacenamiento',
      Tutorial: 'tutorial',
    },
  },
};

function AppNavegador() {
  const { theme, modo } = useTheme();

  const navTheme = modo === 'dark'
    ? { ...DarkTheme, colors: { ...DarkTheme.colors, background: theme.background, card: theme.surface, text: theme.textPrimary, border: theme.border } }
    : { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: theme.background, card: theme.surface, text: theme.textPrimary, border: theme.border } };

  return (
    // Fondo del tema detrás de toda la navegación: la ventana de Android es
    // blanca, y se asomaba en cada transición.
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <StatusBar style={modo === 'dark' ? 'light' : 'dark'} />
<NavigationContainer theme={navTheme} linking={linking}>
       <Stack.Navigator
  screenOptions={{
    headerShown: false,
    animation: 'fade_from_bottom',
    animationDuration: 220,
    // Android muestra un destello blanco durante la transición entre
    // pantallas si el contenedor nativo no tiene un color de fondo fijado
    // desde el primer frame (queda blanco hasta que el contenido real
    // termina de montarse). Fijar contentStyle aquí soluciona el destello
    // para TODAS las navegaciones del Stack.
    contentStyle: { backgroundColor: theme.background },
  }}
>
        <Stack.Screen name="HomeTabs" component={HomeTabs} />
          <Stack.Screen name="AgregarTransaccion" component={AgregarTransaccionScreen} />
          <Stack.Screen name="TodasTransacciones" component={TodasTransaccionesScreen} />
          <Stack.Screen name="Deudas" component={DeudasScreen} />
          <Stack.Screen name="Almacenamiento" component={AlmacenamientoScreen} />
          <Stack.Screen name="Bolsillos" component={BolsillosScreen} />
          {/* El Conversor salió de la barra de pestañas: se abre desde el botón
              del encabezado de Inicio. */}
          <Stack.Screen name="Conversor" component={ConversorScreen} />
          {/* Detalle de Gastos fijos o Bolsillos, desde las filas de Metas */}
          <Stack.Screen name="Seccion" component={SeccionScreen} />
          {/* Reentrada al tutorial desde Ajustes -> "Ver tutorial de nuevo".
              OnboardingScreen recibe "navigation" automáticamente por ser
              una pantalla de Stack, y usa navigation.goBack() como fallback
              cuando no le llega la prop onTerminar (que solo se usa la
              primera vez, cuando App.js la muestra por fuera del Stack). */}
          <Stack.Screen name="Tutorial" component={OnboardingScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </View>
  );
}

function PreguntarNombreScreen({ onListo }) {
  const { theme } = useTheme();
  const [valor, setValor] = useState('');

  const continuar = () => onListo(valor.trim());

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.nombreWrap}>
        <Text style={[styles.nombreTitulo, { color: theme.textPrimary }]}>
          ¿Cómo te llamas?
        </Text>
        <Text style={[styles.nombreSub, { color: theme.textSecondary }]}>
          Así vamos a saludarte cada vez que abras Wallet
        </Text>
        <TextInput
          style={[styles.nombreInput, {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            color: theme.textPrimary,
          }]}
          value={valor}
          onChangeText={setValor}
          placeholder="Tu nombre"
          placeholderTextColor={theme.textMuted}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={continuar}
        />
        <TouchableOpacity
          style={[styles.nombreBtn, { backgroundColor: theme.accent }]}
          onPress={continuar}
          activeOpacity={0.85}
        >
          <Text style={[styles.nombreBtnTexto, { color: theme.background }]}>Continuar</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => onListo('')} activeOpacity={0.7}>
          <Text style={[styles.nombreOmitir, { color: theme.textMuted }]}>Omitir por ahora</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

// Envuelve la app con el tutorial de bienvenida (primer uso) y la pantalla
// de bloqueo (PIN/biometría). Si el usuario ya vio el tutorial y no ha
// activado el bloqueo en Ajustes, esto no cambia nada respecto a antes.
function AppConBloqueo() {
  const [cargandoInicio, setCargandoInicio] = useState(true);
  const [mostrarTutorial, setMostrarTutorial] = useState(false);
  const [mostrarPreguntaNombre, setMostrarPreguntaNombre] = useState(false);
  const [bloqueado, setBloqueado] = useState(false);
  const [bloqueoActivo, setBloqueoActivo] = useState(false);
  const { setNombreUsuario, theme } = useTheme();

  const revisarBloqueo = async () => {
    const activo = await tieneBloqueoActivo();
    setBloqueoActivo(activo);
    setBloqueado(activo);
  };

  useEffect(() => {
    (async () => {
      const tutorialVisto = await AsyncStorage.getItem(STORAGE_KEYS.TUTORIAL_VISTO);
      if (!tutorialVisto) {
        setMostrarTutorial(true);
      } else {
        await revisarBloqueo();
      }
      setCargandoInicio(false);
    })();

    // Pide permiso de notificaciones una vez al iniciar la app.
    pedirPermisoNotificaciones();

    // Si el usuario ya activó la notificación permanente de "gastado hoy"
    // en Ajustes, la refresca apenas se abre la app — así no depende
    // solo del ciclo de 30 min del widget para verse al día.
    // Redibuja los widgets al abrir la app, así reflejan los datos y el
    // diseño actuales sin esperar el ciclo de 30 min de Android.
    refrescarWidgets();

    (async () => {
      if (await estaActivaNotificacionPermanente()) {
        const info = await calcularDatosWidget();
        await actualizarNotificacionPermanente(info);
      }
      // Registra los gastos fijos automáticos que ya vencieron este mes
      // (antes del recordatorio, para que cuenten como movimientos de hoy).
      await registrarGastosFijosAutomaticos().catch(() => {});
      // Reprograma el recordatorio diario de gastos de los próximos días.
      await sincronizarRecordatorioGasto();
      // Por si un gasto fijo automático hizo pasar algún presupuesto.
      await revisarPresupuestos();
    })();
  }, []);

  // Si la app vuelve del segundo plano y el bloqueo está activo, vuelve a pedir desbloqueo.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'active' && bloqueoActivo) {
        setBloqueado(true);
      }
    });
    return () => sub.remove();
  }, [bloqueoActivo]);

  const terminarTutorial = async () => {
    setMostrarTutorial(false);
    setMostrarPreguntaNombre(true);
  };

  const terminarPreguntaNombre = async (nombre) => {
    setNombreUsuario(nombre);
    setMostrarPreguntaNombre(false);
    await revisarBloqueo();
  };

  if (cargandoInicio) return <View style={{ flex: 1, backgroundColor: theme.background }} />;

  if (mostrarTutorial) {
    return <OnboardingScreen onTerminar={terminarTutorial} />;
  }

  if (mostrarPreguntaNombre) {
    return <PreguntarNombreScreen onListo={terminarPreguntaNombre} />;
  }

  if (bloqueado) {
    return <BloqueoScreen onDesbloqueado={() => setBloqueado(false)} />;
  }

  return <AppNavegador />;
}

const styles = StyleSheet.create({
  nombreWrap: { flex: 1, justifyContent: 'center', paddingHorizontal: 28, gap: 10 },
  nombreTitulo: { fontSize: 24, fontWeight: '800' },
  nombreSub: { fontSize: 14, marginBottom: 18 },
  nombreInput: {
    borderWidth: 1, borderRadius: 14, padding: 16,
    fontSize: 16, marginBottom: 16,
  },
  nombreBtn: { paddingVertical: 16, borderRadius: 14, alignItems: 'center' },
  nombreBtnTexto: { fontSize: 16, fontWeight: '700' },
  nombreOmitir: { fontSize: 13, textAlign: 'center', marginTop: 16 },
});

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppConBloqueo />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}