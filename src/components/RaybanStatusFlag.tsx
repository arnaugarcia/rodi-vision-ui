import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useCapture } from '@/capture/composition/CaptureProvider';
import { colors } from '@/theme';

export function RaybanStatusFlag() {
  const {
    connected,
    checking,
    deviceName,
    registrationNeeded,
    registrationState,
    registerGlasses,
  } = useCapture();

  if (checking) {
    return (
      <View
        accessibilityLabel="Buscando Ray-Ban Meta"
        accessibilityRole="text"
        style={[styles.flag, styles.flagChecking]}
      >
        <View style={[styles.dot, styles.dotChecking]} />
        <Text style={styles.labelChecking}>Buscando Ray-Ban Meta…</Text>
      </View>
    );
  }

  if (connected) {
    return (
      <View
        accessibilityLabel={`Ray-Ban Meta detectadas${deviceName ? `: ${deviceName}` : ''}`}
        accessibilityRole="text"
        style={[styles.flag, styles.flagOn]}
      >
        <View style={[styles.dot, styles.dotOn]} />
        <View style={styles.copy}>
          <Text style={styles.labelOn}>Ray-Ban Meta detectadas</Text>
          {deviceName ? <Text style={styles.metaOn}>{deviceName}</Text> : null}
        </View>
      </View>
    );
  }

  const registeredWaiting =
    registrationState === 'registered' || registrationState === 'registering';

  return (
    <View
      accessibilityLabel={
        registeredWaiting
          ? 'Ray-Ban Meta vinculadas. Esperando conexión. Se usará la cámara del teléfono.'
          : 'Ray-Ban Meta no detectadas. Se usará la cámara del teléfono.'
      }
      style={[styles.flag, styles.flagOff]}
    >
      <View style={[styles.dot, registeredWaiting ? styles.dotChecking : styles.dotOff]} />
      <View style={styles.copy}>
        <Text style={styles.labelOff}>
          {registeredWaiting ? 'Ray-Ban Meta vinculadas' : 'Sin Ray-Ban Meta'}
        </Text>
        <Text style={styles.metaOff}>
          {registeredWaiting
            ? 'Esperando conexión · se usará la cámara del teléfono'
            : 'Se usará la cámara del teléfono'}
        </Text>
        {registrationNeeded ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              void registerGlasses().catch(() => {
                // El provider ya filtra "already registered"; otros errores no rompen la UI.
              });
            }}
            style={styles.register}
          >
            <Text style={styles.registerLabel}>Vincular con Meta AI</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flag: {
    alignItems: 'center',
    borderCurve: 'continuous',
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  flagChecking: {
    backgroundColor: 'rgba(54, 55, 58, 0.06)',
    borderColor: 'rgba(54, 55, 58, 0.12)',
  },
  flagOn: {
    backgroundColor: 'rgba(31, 174, 91, 0.14)',
    borderColor: 'rgba(31, 174, 91, 0.35)',
  },
  flagOff: {
    backgroundColor: 'rgba(54, 55, 58, 0.06)',
    borderColor: 'rgba(54, 55, 58, 0.12)',
  },
  dot: {
    borderRadius: 5,
    height: 10,
    width: 10,
  },
  dotChecking: {
    backgroundColor: colors.muted,
  },
  dotOn: {
    backgroundColor: colors.success,
  },
  dotOff: {
    backgroundColor: colors.muted,
  },
  copy: {
    flex: 1,
    gap: 1,
  },
  labelChecking: {
    color: colors.ink,
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  labelOn: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '800',
  },
  metaOn: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '600',
    opacity: 0.75,
  },
  labelOff: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  metaOff: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '600',
    opacity: 0.7,
  },
  register: {
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  registerLabel: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
});
