import { StyleSheet, View } from 'react-native';

import { STEPS } from '@/steps';
import { colors } from '@/theme';

type Props = {
  current: number;
  onDark?: boolean;
};

export function StepTrack({ current, onDark = false }: Props) {
  return (
    <View style={styles.track}>
      {STEPS.map((step, index) => {
        const filled = index <= current;
        return (
          <View
            key={step.id}
            style={[
              styles.segment,
              filled ? styles.filled : null,
              !filled && onDark ? styles.emptyOnDark : null,
              !filled && !onDark ? styles.emptyOnLight : null,
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    gap: 6,
  },
  segment: {
    borderRadius: 99,
    flex: 1,
    height: 4,
  },
  filled: {
    backgroundColor: colors.yellow,
  },
  emptyOnDark: {
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  emptyOnLight: {
    backgroundColor: colors.line,
  },
});
