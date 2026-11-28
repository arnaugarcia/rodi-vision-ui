import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme';

type Variant = 'light' | 'yellow' | 'dark';

type Props = {
  width?: number;
  variant?: Variant;
};

const PALETTE = {
  light: {
    bar: colors.yellow,
    rodi: colors.yellow,
    rest: colors.ink,
  },
  yellow: {
    bar: colors.ink,
    rodi: colors.ink,
    rest: colors.ink,
  },
  dark: {
    bar: colors.yellow,
    rodi: colors.yellow,
    rest: colors.white,
  },
} as const;

export function BrandMark({ width = 280, variant = 'light' }: Props) {
  const palette = PALETTE[variant];
  const fontSize = Math.max(14, Math.round(width * 0.072));
  const barWidth = Math.max(2, Math.round(fontSize * 0.1));
  const barHeight = Math.round(fontSize * 0.82);

  return (
    <View
      accessibilityLabel="Rodi Motor Services"
      accessibilityRole="image"
      style={[styles.row, { width, gap: Math.round(fontSize * 0.18) }]}
    >
      <View style={[styles.bar, { width: barWidth, height: barHeight, backgroundColor: palette.bar }]} />
      <Text style={[styles.word, { fontSize, color: palette.rodi }]}>RODI</Text>
      <View style={[styles.bar, { width: barWidth, height: barHeight, backgroundColor: palette.bar }]} />
      <Text style={[styles.word, { fontSize, color: palette.rest }]} numberOfLines={1}>
        MOTOR SERVICES
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
  },
  bar: {
    borderCurve: 'continuous',
    borderRadius: 1,
  },
  word: {
    fontFamily: 'FiraSansCondensed_900Black',
    fontWeight: '900',
    letterSpacing: -0.4,
    textTransform: 'uppercase',
  },
});
