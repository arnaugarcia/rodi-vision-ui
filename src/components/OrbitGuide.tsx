import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme';

type Props = {
  progress: number;
  recording: boolean;
  seconds: number;
  /** When true, degrees come from device yaw; otherwise time estimate */
  trackingYaw: boolean;
  complete: boolean;
  /** Sustituye el texto bajo el anillo (p. ej. instrucciones gafas). */
  hint?: string;
};

function formatTime(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function OrbitGuide({
  progress,
  recording,
  seconds,
  trackingYaw,
  complete,
  hint,
}: Props) {
  const clamped = Math.min(1, Math.max(0, progress));
  const degrees = Math.round(clamped * 360);
  const defaultHint = !recording
    ? 'Graba un vídeo dando una vuelta completa al coche'
    : complete
      ? 'Vuelta completa · puedes detener la grabación'
      : trackingYaw
        ? 'Sigue rodeando el vehículo: el anillo mide tu giro'
        : 'Sigue rodeando el vehículo hasta completar el círculo';

  return (
    <View pointerEvents="none" style={styles.root}>
      <View style={styles.ringTrack}>
        <View
          style={[
            styles.ringSweep,
            {
              experimental_backgroundImage: `conic-gradient(${colors.yellow} ${degrees}deg, rgba(255,255,255,0.18) ${degrees}deg)`,
            },
          ]}
        />
        <View style={styles.ringHole}>
          <Text style={styles.degrees}>{degrees}°</Text>
          <Text style={styles.timer}>{formatTime(seconds)}</Text>
        </View>
      </View>
      <Text style={styles.hint}>{hint ?? defaultHint}</Text>
    </View>
  );
}

const SIZE = 168;
const SWEEP = 14;

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    gap: 16,
  },
  ringTrack: {
    alignItems: 'center',
    height: SIZE,
    justifyContent: 'center',
    width: SIZE,
  },
  ringSweep: {
    borderCurve: 'continuous',
    borderRadius: SIZE / 2,
    height: SIZE,
    position: 'absolute',
    width: SIZE,
  },
  ringHole: {
    alignItems: 'center',
    backgroundColor: 'rgba(10, 14, 20, 0.72)',
    borderCurve: 'continuous',
    borderRadius: (SIZE - SWEEP * 2) / 2,
    height: SIZE - SWEEP * 2,
    justifyContent: 'center',
    width: SIZE - SWEEP * 2,
  },
  degrees: {
    color: colors.yellow,
    fontSize: 28,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
  },
  timer: {
    color: colors.white,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    fontWeight: '700',
    marginTop: 2,
  },
  hint: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '600',
    paddingHorizontal: 28,
    textAlign: 'center',
  },
});
