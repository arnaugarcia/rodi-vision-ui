import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/BrandMark';
import { StepTrack } from '@/components/StepTrack';
import { colors, space } from '@/theme';

type Props = {
  stepIndex: number;
  title: string;
  onBack: () => void;
};

export function StepHeader({ stepIndex, title, onBack }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
      <BrandMark width={168} />
      <View style={styles.row}>
        <Pressable accessibilityRole="button" hitSlop={12} onPress={onBack}>
          <Text style={styles.back}>Atrás</Text>
        </Pressable>
        <Text style={styles.kicker}>Paso {stepIndex + 1} de 4</Text>
      </View>
      <Text style={styles.title}>{title}</Text>
      <StepTrack current={stepIndex} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.white,
    borderBottomColor: colors.line,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
    paddingBottom: 16,
    paddingHorizontal: space.screen,
  },
  row: {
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
    fontSize: 22,
    fontWeight: '700',
  },
});
