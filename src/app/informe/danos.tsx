import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { promptDanos } from '@/capture/application/stepPrompts';
import { useCapture } from '@/capture/composition/CaptureProvider';
import { useStepCapture } from '@/capture/composition/useStepCapture';
import { useStepVoiceGuide } from '@/capture/composition/useStepVoiceGuide';
import { BrandMark } from '@/components/BrandMark';
import { OrbitGuide } from '@/components/OrbitGuide';
import { PrimaryButton } from '@/components/PrimaryButton';
import { StepTrack } from '@/components/StepTrack';
import { VideoReview } from '@/components/VideoReview';
import { useOrbitYaw } from '@/hooks/useOrbitYaw';
import { useInforme } from '@/state/informe';
import { colors, space } from '@/theme';

/** Fallback si el sensor de movimiento no está disponible */
const ORBIT_SECONDS = 40;
const MAX_SECONDS = 90;

export default function DanosScreen() {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { connected } = useCapture();
  const { damageVideoUri, setDamageVideoUri } = useInforme();
  const [permission, requestPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();
  const cameraRef = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [torch, setTorch] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [pendingUri, setPendingUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recordingRef = useRef(false);
  const pendingRef = useRef<string | null>(null);
  const readyRef = useRef(false);
  const orbitCompleteHapticRef = useRef(false);
  const orbit = useOrbitYaw(recording);

  useEffect(() => {
    pendingRef.current = pendingUri;
    readyRef.current = ready;
  }, [pendingUri, ready]);

  useEffect(() => {
    const camera = cameraRef.current;
    return () => {
      if (recordingRef.current) {
        camera?.stopRecording();
      }
    };
  }, []);

  useEffect(() => {
    if (!recording) {
      orbitCompleteHapticRef.current = false;
      return;
    }
    if (orbit.complete && !orbitCompleteHapticRef.current) {
      orbitCompleteHapticRef.current = true;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [orbit.complete, recording]);

  const startRecording = async () => {
    if (!cameraRef.current || !readyRef.current || recordingRef.current || pendingRef.current) {
      return;
    }
    setError(null);
    setElapsed(0);
    setRecording(true);
    recordingRef.current = true;
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const video = await cameraRef.current.recordAsync({
        maxDuration: MAX_SECONDS,
      });
      if (video?.uri) {
        setPendingUri(video.uri);
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        setError('No se ha podido guardar el vídeo.');
      }
    } catch {
      if (recordingRef.current) {
        setError('No se ha podido grabar el vídeo. Inténtalo de nuevo.');
      }
    } finally {
      recordingRef.current = false;
      setRecording(false);
    }
  };

  const stopRecording = () => {
    if (!recordingRef.current) {
      return;
    }
    cameraRef.current?.stopRecording();
  };

  // Vídeo 360 aún va al teléfono; el botón de las gafas controla start/stop del paso.
  useStepCapture({
    stepId: 'danos',
    enabled: !pendingUri && Boolean(permission?.granted && micPermission?.granted),
    onShortPress: () => {
      if (recordingRef.current) {
        stopRecording();
      } else {
        void startRecording();
      }
    },
    onHold: () => {
      if (!recordingRef.current) {
        void startRecording();
      }
    },
    onDoublePress: () => {
      stopRecording();
    },
  });

  useStepVoiceGuide({
    promptKey: 'danos',
    text: promptDanos(),
    enabled: !pendingUri && !recording,
  });

  const savePending = async () => {
    if (!pendingUri) {
      return;
    }
    setDamageVideoUri(pendingUri);
    setPendingUri(null);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.push('/informe/flancos');
  };

  const discardPending = () => {
    setPendingUri(null);
    setElapsed(0);
  };

  if (!permission || !micPermission) {
    return <View style={styles.permissionScreen} />;
  }

  if (!permission.granted || !micPermission.granted) {
    const needsCamera = !permission.granted;
    const canAskAgain = needsCamera ? permission.canAskAgain : micPermission.canAskAgain;
    const requestAccess = () => {
      if (needsCamera) {
        void requestPermission();
      } else {
        void requestMicPermission();
      }
    };

    return (
      <View style={[styles.permissionScreen, { paddingTop: insets.top + 24 }]}>
        <BrandMark variant="yellow" width={240} />
        <View style={styles.permissionCopy}>
          <Text style={styles.permissionKicker}>Paso 2 de 4</Text>
          <Text style={styles.permissionTitle}>Daños · vídeo 360</Text>
          <Text style={styles.permissionBody}>
            {needsCamera
              ? 'Rodi Vision necesita la cámara para grabar un vídeo rodeando el vehículo.'
              : 'Rodi Vision necesita el micrófono para grabar el audio del vídeo 360.'}
          </Text>
        </View>
        <View style={[styles.permissionActions, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          {canAskAgain ? (
            <PrimaryButton
              label={needsCamera ? 'Permitir cámara' : 'Permitir micrófono'}
              onPress={requestAccess}
            />
          ) : (
            <PrimaryButton label="Abrir ajustes" onPress={() => void Linking.openSettings()} />
          )}
          <Pressable accessibilityRole="button" onPress={() => router.back()}>
            <Text style={styles.permissionBack}>Volver</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const progress = orbit.tracking ? orbit.progress : elapsed / ORBIT_SECONDS;
  const canContinue = Boolean(damageVideoUri);

  return (
    <View style={styles.screen}>
      {focused && !pendingUri ? (
        <CameraView
          ref={cameraRef}
          facing="back"
          enableTorch={torch}
          mode="video"
          videoQuality="1080p"
          style={styles.camera}
          onCameraReady={() => setReady(true)}
          onRecordingProgress={({ duration }) => {
            setElapsed(duration);
          }}
        />
      ) : (
        <View style={styles.camera} />
      )}

      {!pendingUri ? (
        <View style={styles.guideLayer} pointerEvents="none">
          <OrbitGuide
            progress={progress}
            recording={recording}
            seconds={elapsed}
            trackingYaw={orbit.tracking}
            complete={orbit.tracking ? orbit.complete : elapsed >= ORBIT_SECONDS}
          />
        </View>
      ) : null}

      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <View style={styles.brandChip}>
          <BrandMark variant="yellow" width={150} />
        </View>
        <View style={styles.topRow}>
          <Pressable
            accessibilityRole="button"
            hitSlop={12}
            disabled={recording}
            onPress={() => router.back()}
          >
            <Text style={[styles.topAction, recording ? styles.topActionDisabled : null]}>Atrás</Text>
          </Pressable>
          <Text style={styles.kicker}>Paso 2 de 4</Text>
        </View>
        <Text style={styles.title}>Daños detectados</Text>
        <Text style={styles.subtitle}>
          {connected
            ? 'Vídeo 360 · pulsación corta en las gafas inicia/para.'
            : 'Vídeo 360 alrededor del vehículo.'}
        </Text>
        <StepTrack current={1} onDark />
      </View>

      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>
            {recording
              ? 'Grabando recorrido'
              : damageVideoUri
                ? 'Vídeo 360 guardado'
                : 'Listo para grabar'}
          </Text>
          <Text style={styles.sheetMeta}>
            {recording
              ? orbit.complete
                ? 'Vuelta completa'
                : orbit.tracking
                  ? 'Giro del teléfono'
                  : 'Mantén el coche centrado'
              : 'Con audio · mide el giro'}
          </Text>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.controls}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: torch, disabled: recording }}
            disabled={recording}
            onPress={() => setTorch((current) => !current)}
            style={styles.sideControl}
          >
            <Text style={[styles.sideLabel, torch ? styles.sideLabelOn : null]}>
              {torch ? 'Luz on' : 'Luz'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityLabel={recording ? 'Detener grabación' : 'Empezar vídeo 360'}
            accessibilityRole="button"
            disabled={!ready || Boolean(pendingUri)}
            onPress={() => {
              if (recording) {
                stopRecording();
              } else {
                void startRecording();
              }
            }}
            style={({ pressed }) => [
              styles.shutter,
              recording ? styles.shutterRecording : null,
              pressed ? styles.shutterPressed : null,
              !ready ? styles.shutterDisabled : null,
            ]}
          >
            {recording ? <View style={styles.stopIcon} /> : null}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !canContinue || recording }}
            disabled={!canContinue || recording}
            onPress={() => router.push('/informe/flancos')}
            style={styles.sideControl}
          >
            <Text style={[styles.sideLabel, canContinue && !recording ? styles.sideLabelOn : null]}>
              Continuar
            </Text>
          </Pressable>
        </View>
      </View>

      {pendingUri ? (
        <View style={styles.review}>
          <VideoReview uri={pendingUri} />
          <View style={[styles.reviewBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Text style={styles.reviewTitle}>¿Usar este vídeo 360?</Text>
            <View style={styles.reviewActions}>
              <Pressable accessibilityRole="button" onPress={discardPending} style={styles.ghost}>
                <Text style={styles.ghostLabel}>Repetir</Text>
              </Pressable>
              <View style={styles.reviewPrimary}>
                <PrimaryButton label="Confirmar vídeo" onPress={() => void savePending()} />
              </View>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.ink,
    flex: 1,
  },
  camera: {
    flex: 1,
  },
  guideLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 40,
  },
  topBar: {
    experimental_backgroundImage:
      'linear-gradient(to bottom, rgba(54, 55, 58, 0.78), rgba(54, 55, 58, 0))',
    gap: 8,
    left: 0,
    paddingBottom: 36,
    paddingHorizontal: space.screen,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 2,
  },
  brandChip: {
    alignSelf: 'flex-start',
    backgroundColor: colors.yellow,
    borderCurve: 'continuous',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  topRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  topAction: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '700',
  },
  topActionDisabled: {
    opacity: 0.35,
  },
  kicker: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  title: {
    color: colors.white,
    fontSize: 28,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.white,
    fontSize: 17,
  },
  sheet: {
    backgroundColor: colors.ink,
    borderCurve: 'continuous',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    gap: 14,
    marginTop: -28,
    paddingHorizontal: space.screen,
    paddingTop: 18,
    zIndex: 2,
  },
  sheetHead: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '700',
  },
  sheetMeta: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 13,
    fontWeight: '600',
  },
  error: {
    color: colors.yellow,
    fontSize: 15,
    fontWeight: '600',
  },
  controls: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sideControl: {
    alignItems: 'center',
    minWidth: 88,
    paddingVertical: 12,
  },
  sideLabel: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 17,
    fontWeight: '700',
  },
  sideLabelOn: {
    color: colors.yellow,
  },
  shutter: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.yellow,
    borderCurve: 'continuous',
    borderRadius: 37,
    borderWidth: 4,
    height: 74,
    justifyContent: 'center',
    width: 74,
  },
  shutterRecording: {
    backgroundColor: colors.danger,
    borderColor: colors.white,
  },
  shutterPressed: {
    opacity: 0.85,
  },
  shutterDisabled: {
    opacity: 0.45,
  },
  stopIcon: {
    backgroundColor: colors.white,
    borderCurve: 'continuous',
    borderRadius: 4,
    height: 26,
    width: 26,
  },
  review: {
    backgroundColor: colors.ink,
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 5,
  },
  reviewBar: {
    gap: 14,
    paddingHorizontal: space.screen,
    paddingTop: 16,
  },
  reviewTitle: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '700',
  },
  reviewActions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  reviewPrimary: {
    flex: 1,
  },
  ghost: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    minWidth: 96,
  },
  ghostLabel: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '700',
  },
  permissionScreen: {
    backgroundColor: colors.yellow,
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: space.screen,
  },
  permissionCopy: {
    gap: 8,
  },
  permissionKicker: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  permissionTitle: {
    color: colors.ink,
    fontSize: 34,
    fontWeight: '700',
  },
  permissionBody: {
    color: colors.ink,
    fontSize: 17,
  },
  permissionActions: {
    gap: 16,
  },
  permissionBack: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
});
