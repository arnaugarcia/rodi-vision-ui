import { type ReactNode, useRef } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors } from '@/theme';

const DELETE_THRESHOLD = 120;
const MAX_DRAG = 220;

type Props = {
  children: ReactNode;
  onDelete: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Deslizar a la derecha: revela «Eliminar».
 * Si el gesto supera el umbral o se suelta con velocidad, elimina.
 */
export function SwipeToDeleteRow({ children, onDelete, disabled = false, style }: Props) {
  const translateX = useRef(new Animated.Value(0)).current;
  const deleting = useRef(false);

  const reset = () => {
    Animated.spring(translateX, {
      toValue: 0,
      useNativeDriver: true,
      bounciness: 6,
    }).start();
  };

  const finishDelete = () => {
    if (deleting.current) {
      return;
    }
    deleting.current = true;
    Animated.timing(translateX, {
      toValue: MAX_DRAG + 80,
      duration: 160,
      useNativeDriver: true,
    }).start(() => {
      onDelete();
      deleting.current = false;
      translateX.setValue(0);
    });
  };

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, gesture) =>
        !disabled && Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderMove: (_evt, gesture) => {
        if (disabled) {
          return;
        }
        const next = Math.max(0, Math.min(gesture.dx, MAX_DRAG));
        translateX.setValue(next);
      },
      onPanResponderRelease: (_evt, gesture) => {
        if (disabled) {
          return;
        }
        const shouldDelete = gesture.dx >= DELETE_THRESHOLD || gesture.vx > 0.85;
        if (shouldDelete) {
          finishDelete();
        } else {
          reset();
        }
      },
      onPanResponderTerminate: () => {
        reset();
      },
    }),
  ).current;

  return (
    <View style={[styles.wrap, style]}>
      <View style={styles.underlay} pointerEvents="none">
        <Text style={styles.underlayLabel}>Eliminar</Text>
      </View>
      <Animated.View
        style={[styles.foreground, { transform: [{ translateX }] }]}
        {...pan.panHandlers}
      >
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderCurve: 'continuous',
    borderRadius: 18,
    overflow: 'hidden',
  },
  underlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'flex-start',
    backgroundColor: colors.danger,
    justifyContent: 'center',
    paddingLeft: 22,
  },
  underlayLabel: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  foreground: {
    backgroundColor: 'transparent',
  },
});
