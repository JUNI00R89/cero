import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import MetaAhorro from '../components/MetaAhorro';
import GastosFijos from '../components/GastosFijos';
import Bolsillos from '../components/Bolsillos';

export default function MetaAhorroScreen() {
  const { theme } = useTheme();
  const { esTablet } = useResponsiveLayout();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 14, borderBottomColor: theme.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Feather name="flag" size={20} color={theme.textPrimary} />
          <Text style={[styles.headerTitulo, { color: theme.textPrimary }]}>Metas de ahorro</Text>
        </View>
        <Text style={[styles.headerDesc, { color: theme.textSecondary }]}>
          Define tus objetivos y sigue tu progreso
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + 40 },
          esTablet && { maxWidth: 600, alignSelf: 'center', width: '100%' },
        ]}
      >
        <MetaAhorro />
        <GastosFijos />
        <Bolsillos />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    gap: 4,
  },
  headerTitulo: { fontSize: 20, fontWeight: '800' },
  headerDesc: { fontSize: 13 },
  scroll: { paddingTop: 4 },
});