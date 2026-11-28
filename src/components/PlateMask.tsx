import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { PlateGuide } from '@/components/PlateGuide';
import { PLATE_ASPECT, colors, space } from '@/theme';

export function PlateMask() {
  const [width, setWidth] = useState(0);

  const onLayout = (event: LayoutChangeEvent) => {
    setWidth(event.nativeEvent.layout.width);
  };

  const guideWidth = width > 0 ? Math.min(width - space.screen * 2, 360) : 0;
  const guideHeight = guideWidth > 0 ? Math.round(guideWidth / PLATE_ASPECT) : 0;

  return (
    <View pointerEvents="none" style={styles.root} onLayout={onLayout}>
      <View style={styles.flexMask} />
      <View style={styles.row}>
        <View style={styles.sideMask} />
        <View style={{ width: guideWidth, height: guideHeight }}>
          {guideWidth > 0 ? <PlateGuide width={guideWidth} /> : null}
        </View>
        <View style={styles.sideMask} />
      </View>
      <View style={styles.bottom}>
        <Text style={styles.hint}>Centra la matrícula dentro del marco</Text>
        <Text style={styles.meta}>Formato europeo · banda azul a la izquierda</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
  },
  flexMask: {
    backgroundColor: 'rgba(10, 14, 20, 0.55)',
    flex: 1,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  sideMask: {
    backgroundColor: 'rgba(10, 14, 20, 0.55)',
    flex: 1,
    height: '100%',
  },
  bottom: {
    alignItems: 'center',
    backgroundColor: 'rgba(10, 14, 20, 0.55)',
    flex: 1,
    gap: 6,
    paddingTop: 18,
  },
  hint: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  meta: {
    color: colors.scan,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
});
