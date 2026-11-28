import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CAR_TOP_ASPECT, TIRES, type TireId } from '@/tires';
import { colors } from '@/theme';

type Props = {
  width: number;
  photos: Record<TireId, string | null>;
  /** Si se pasa, el verde = análisis completo (no solo foto). */
  completed?: Partial<Record<TireId, boolean>>;
  /** Análisis parcial: hay foto pero faltan campos. */
  partial?: Partial<Record<TireId, boolean>>;
  activeId?: TireId | null;
  onSelect?: (id: TireId) => void;
  compact?: boolean;
};

export function CarDiagram({
  width,
  photos,
  completed,
  partial,
  activeId = null,
  onSelect,
  compact = false,
}: Props) {
  const height = Math.round(width / CAR_TOP_ASPECT);
  const marker = compact ? 28 : 36;

  return (
    <View style={[styles.wrap, { width, height }]}>
      <Image
        accessibilityLabel="Esquema del vehículo visto desde arriba"
        contentFit="contain"
        source={require('../../assets/brand/car-top.png')}
        style={{ width, height }}
      />
      {TIRES.map((tire) => {
        const done = completed !== undefined ? Boolean(completed[tire.id]) : Boolean(photos[tire.id]);
        const isPartial = !done && Boolean(partial?.[tire.id]);
        const active = activeId === tire.id;
        return (
          <Pressable
            key={tire.id}
            accessibilityLabel={tire.label}
            accessibilityRole="button"
            accessibilityState={{ selected: active, checked: done }}
            disabled={!onSelect}
            hitSlop={8}
            onPress={onSelect ? () => onSelect(tire.id) : undefined}
            style={[
              styles.marker,
              {
                width: marker,
                height: marker,
                borderRadius: marker / 2,
                left: width * tire.x - marker / 2,
                top: height * tire.y - marker / 2,
              },
              done ? styles.done : null,
              isPartial && !done ? styles.partial : null,
              active && !done ? styles.active : null,
              !done && !active && !isPartial ? styles.idle : null,
            ]}
          >
            <Text
              style={[
                styles.markerLabel,
                done ? styles.markerLabelDone : null,
                isPartial && !done ? styles.markerLabelPartial : null,
                active && !done ? styles.markerLabelActive : null,
              ]}
            >
              {tire.short}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'center',
  },
  marker: {
    alignItems: 'center',
    borderWidth: 3,
    justifyContent: 'center',
    position: 'absolute',
  },
  idle: {
    backgroundColor: colors.white,
    borderColor: colors.ink,
  },
  active: {
    backgroundColor: colors.yellow,
    borderColor: colors.scan,
    boxShadow: '0 0 0 4px rgba(0, 212, 255, 0.35)',
  },
  done: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  partial: {
    backgroundColor: colors.yellow,
    borderColor: colors.ink,
  },
  markerLabel: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: '800',
  },
  markerLabelActive: {
    color: colors.ink,
  },
  markerLabelPartial: {
    color: colors.ink,
  },
  markerLabelDone: {
    color: colors.white,
  },
});
