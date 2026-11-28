import { useEffect, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, space } from '@/theme';

const DRAWER_WIDTH = Math.min(280, Dimensions.get('window').width * 0.76);

type Props = {
  visible: boolean;
  onClose: () => void;
  onOpenVehicles: () => void;
  onOpenProfile: () => void;
};

export function HomeMenu({ visible, onClose, onOpenVehicles, onOpenProfile }: Props) {
  const insets = useSafeAreaInsets();
  const slideX = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 160, useNativeDriver: true }),
        Animated.timing(slideX, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
      return;
    }
    Animated.parallel([
      Animated.timing(fade, { toValue: 0, duration: 140, useNativeDriver: true }),
      Animated.timing(slideX, {
        toValue: -DRAWER_WIDTH,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();
  }, [visible, fade, slideX]);

  return (
    <Modal animationType="none" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: fade }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar menú"
            style={StyleSheet.absoluteFill}
            onPress={onClose}
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.drawer,
            {
              width: DRAWER_WIDTH,
              paddingTop: insets.top + 28,
              paddingBottom: Math.max(insets.bottom, 20),
              transform: [{ translateX: slideX }],
            },
          ]}
        >
          <Text style={styles.title}>Taller</Text>

          <Pressable
            accessibilityRole="button"
            onPress={onOpenVehicles}
            style={({ pressed }) => [styles.item, pressed ? styles.itemPressed : null]}
          >
            <Text style={styles.itemLabel}>Vehículos</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={onOpenProfile}
            style={({ pressed }) => [styles.item, pressed ? styles.itemPressed : null]}
          >
            <Text style={styles.itemLabel}>Perfil</Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(54, 55, 58, 0.22)',
  },
  drawer: {
    backgroundColor: colors.white,
    bottom: 0,
    gap: 4,
    left: 0,
    paddingHorizontal: space.screen,
    position: 'absolute',
    top: 0,
  },
  title: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.4,
    marginBottom: 12,
  },
  item: {
    borderCurve: 'continuous',
    borderRadius: 10,
    paddingHorizontal: 4,
    paddingVertical: 14,
  },
  itemPressed: {
    backgroundColor: colors.canvas,
  },
  itemLabel: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: '600',
  },
});
