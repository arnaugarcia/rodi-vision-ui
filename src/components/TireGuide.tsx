import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { colors } from '@/theme';

export function TireGuide() {
  const { width, height } = useWindowDimensions();
  const size = Math.min(width * 0.72, height * 0.38, 280);

  return (
    <View pointerEvents="none" style={styles.root}>
      <View style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    borderColor: colors.white,
    borderWidth: 4,
  },
});
