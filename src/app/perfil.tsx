import { Image } from 'expo-image';
import { router } from 'expo-router';
import { type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/BrandMark';
import { colors, space } from '@/theme';
import { MOCK_OPERATOR } from '@/workshop/mock';

export default function PerfilScreen() {
  const insets = useSafeAreaInsets();
  const profile = MOCK_OPERATOR;

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <BrandMark width={168} />
        <View style={styles.headerRow}>
          <Pressable accessibilityRole="button" hitSlop={12} onPress={() => router.back()}>
            <Text style={styles.back}>Atrás</Text>
          </Pressable>
          <Text style={styles.kicker}>Operario</Text>
        </View>
        <Text style={styles.title}>Mi perfil</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 24) }]}
      >
        <View style={styles.hero}>
          <Image source={{ uri: profile.avatarUrl }} style={styles.avatar} contentFit="cover" />
          <View style={styles.heroCopy}>
            <Text style={styles.name}>{profile.name}</Text>
            <Text style={styles.role}>{profile.role}</Text>
            <Text style={styles.center}>{profile.center}</Text>
          </View>
        </View>

        <View style={styles.stats}>
          <Stat label="Hoy" value={String(profile.vehiclesToday)} hint="vehículos" />
          <Stat label="Abiertas" value={String(profile.openWorkOrders)} hint="órdenes" />
          <Stat label="Turno" value="Mañana" hint={profile.shift.split('·')[1]?.trim() ?? ''} />
        </View>

        <Section title="Identificación">
          <Row label="Nº empleado" value={profile.employeeId} />
          <Row label="Email" value={profile.email} />
          <Row label="Teléfono" value={profile.phone} />
          <Row label="Turno" value={profile.shift} />
        </Section>

        <Section title="Certificaciones">
          {profile.certifications.map((item) => (
            <View key={item} style={styles.chip}>
              <Text style={styles.chipLabel}>{item}</Text>
            </View>
          ))}
        </Section>

        <Text style={styles.footnote}>Datos de demo para la recepción de taller.</Text>
      </ScrollView>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statHint}>{hint}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.canvas,
    flex: 1,
  },
  header: {
    backgroundColor: colors.white,
    borderBottomColor: colors.line,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
    paddingBottom: 16,
    paddingHorizontal: space.screen,
  },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  back: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: '600',
  },
  kicker: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  title: {
    color: colors.ink,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  content: {
    gap: 16,
    paddingHorizontal: space.screen,
    paddingTop: 16,
  },
  hero: {
    alignItems: 'center',
    backgroundColor: colors.yellow,
    borderCurve: 'continuous',
    borderRadius: 24,
    flexDirection: 'row',
    gap: 16,
    padding: 18,
  },
  avatar: {
    backgroundColor: colors.white,
    borderRadius: 36,
    height: 72,
    width: 72,
  },
  heroCopy: {
    flex: 1,
    gap: 2,
  },
  name: {
    color: colors.ink,
    fontSize: 22,
    fontWeight: '700',
  },
  role: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '600',
  },
  center: {
    color: colors.ink,
    fontSize: 14,
    opacity: 0.8,
  },
  stats: {
    flexDirection: 'row',
    gap: 10,
  },
  stat: {
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderCurve: 'continuous',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    flex: 1,
    gap: 2,
    padding: 12,
  },
  statLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  statValue: {
    color: colors.ink,
    fontSize: 22,
    fontWeight: '700',
  },
  statHint: {
    color: colors.muted,
    fontSize: 12,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  sectionBody: {
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderCurve: 'continuous',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 2,
    overflow: 'hidden',
    paddingVertical: 4,
  },
  row: {
    gap: 2,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  rowValue: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '600',
  },
  chip: {
    borderBottomColor: colors.line,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  chipLabel: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '600',
  },
  footnote: {
    color: colors.muted,
    fontSize: 13,
    textAlign: 'center',
  },
});
