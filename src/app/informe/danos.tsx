import { EMWDATStreamView } from '@chrisgocode/expo-meta-wearables-dat';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { promptDanos } from '@/capture/application/stepPrompts';
import { useCapture } from '@/capture/composition/CaptureProvider';
import { useDanosRecording } from '@/capture/composition/useDanosRecording';
import { useStepCapture } from '@/capture/composition/useStepCapture';
import { useStepVoiceGuide } from '@/capture/composition/useStepVoiceGuide';
import { CaptureError } from '@/capture/domain/types';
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
  const { captureFor, phone, rayban, connected, deviceName } = useCapture();
  const capturePort = captureFor('video');
  const usingRayban = capturePort.source === 'rayban';
  const { damageVideoUri, setDamageVideoUri, startWalkaroundUpload } = useInforme();
  const [permission, requestPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();
  const cameraRef = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [torch, setTorch] = useState(false);
  const [streamReady, setStreamReady] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const readyRef = useRef(false);
  const orbitCompleteHapticRef = useRef(false);

  const recording = useDanosRecording(capturePort, {
    maxDurationSec: MAX_SECONDS,
    canStart: () => (usingRayban ? true : Boolean(cameraRef.current && readyRef.current)),
  });

  const orbit = useOrbitYaw(recording.recording && !recording.starting && !usingRayban);

  useEffect(() => {
    readyRef.current = usingRayban ? true : ready;
  }, [ready, usingRayban]);

  // Precalentar stream al entrar: preview visible antes de grabar.
  useEffect(() => {
    if (!usingRayban || !focused || recording.pendingUri) {
      return;
    }
    let cancelled = false;
    setStreamReady(false);
    void (async () => {
      try {
        await rayban.prepareStream();
        if (!cancelled) {
          setStreamReady(true);
          setStreamError(null);
        }
      } catch (cause) {
        if (!cancelled) {
          setStreamReady(false);
          setStreamError(
            cause instanceof CaptureError
              ? cause.message
              : 'No se pudo abrir el stream de las gafas.',
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [usingRayban, focused, recording.pendingUri, rayban]);

  useEffect(() => {
    return () => {
      if (usingRayban) {
        void rayban.endStream().catch(() => undefined);
      }
    };
  }, [usingRayban, rayban]);

  useEffect(() => {
    if (usingRayban) {
      phone.bindController(null);
      setReady(true);
      return;
    }

    phone.bindController({
      takePicture: async () => {
        throw new CaptureError('Foto no disponible en daños.', 'UNSUPPORTED');
      },
      startRecording: async (maxDurationSec) => {
        const video = await cameraRef.current?.recordAsync({
          maxDuration: maxDurationSec ?? MAX_SECONDS,
          codec: 'avc1',
        });
        if (!video?.uri) {
          throw new CaptureError('No se ha podido guardar el vídeo.', 'CAPTURE_FAILED');
        }
        return video.uri;
      },
      stopRecording: () => {
        cameraRef.current?.stopRecording();
      },
    });

    return () => {
      phone.bindController(null);
    };
  }, [phone, usingRayban, ready]);

  useEffect(() => {
    if (!recording.recording) {
      orbitCompleteHapticRef.current = false;
      return;
    }
    if (orbit.complete && !orbitCompleteHapticRef.current) {
      orbitCompleteHapticRef.current = true;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [orbit.complete, recording.recording]);

  useStepCapture({
    stepId: 'danos',
    enabled:
      !recording.pendingUri &&
      (usingRayban || Boolean(permission?.granted && micPermission?.granted)),
    onShortPress: () => {
      recording.toggle();
    },
    onHold: () => {
      if (!recording.busy) {
        recording.toggle();
      }
    },
    onDoublePress: () => {
      recording.requestStop();
    },
  });

  useStepVoiceGuide({
    promptKey: 'danos',
    text: promptDanos(),
    enabled: !recording.pendingUri && !recording.busy,
  });

  const savePending = async () => {
    if (!recording.pendingUri) {
      return;
    }
    const uri = recording.pendingUri;
    setDamageVideoUri(uri);
    recording.discardReview();
    // Subida en segundo plano: no bloquea flancos ni el resto del flujo.
    startWalkaroundUpload(uri);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.push('/informe/flancos');
  };

  if (!usingRayban) {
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
  }

  const elapsed = recording.elapsedSec;
  const progress = orbit.tracking ? orbit.progress : elapsed / ORBIT_SECONDS;
  const canContinue = Boolean(damageVideoUri);
  const busy = recording.busy;
  const shutterReady = usingRayban || ready;
  const error = recording.error ?? streamError;

  return (
    <View style={styles.screen}>
      {usingRayban ? (
        <View style={styles.camera}>
          <EMWDATStreamView
            isActive={!recording.pendingUri}
            resizeMode="cover"
            style={styles.camera}
          />
        </View>
      ) : focused && !recording.pendingUri ? (
        <CameraView
          ref={cameraRef}
          facing="back"
          enableTorch={torch}
          mode="video"
          videoQuality="720p"
          videoBitrate={2_000_000}
          style={styles.camera}
          onCameraReady={() => setReady(true)}
          onRecordingProgress={({ duration }) => {
            recording.setElapsedFromCamera(duration);
          }}
        />
      ) : (
        <View style={styles.camera} />
      )}

      {/* Anillo solo con el teléfono: con gafas el yaw no se mide y el texto chocaba con el preview. */}
      {!recording.pendingUri && !usingRayban ? (
        <View style={styles.guideLayer} pointerEvents="none">
          <OrbitGuide
            progress={progress}
            recording={recording.recording && !recording.starting}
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
            disabled={busy}
            onPress={() => router.back()}
          >
            <Text style={[styles.topAction, busy ? styles.topActionDisabled : null]}>Atrás</Text>
          </Pressable>
          <Text style={styles.kicker}>Paso 2 de 4</Text>
        </View>
        <Text style={styles.title}>Daños detectados</Text>
        <Text style={styles.subtitle}>
          {usingRayban || connected
            ? `Gafas${deviceName ? ` · ${deviceName}` : ''} · pulsación corta inicia/para`
            : 'Vídeo 360 alrededor del vehículo.'}
        </Text>
        <StepTrack current={1} onDark />
      </View>

      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>
            {recording.starting
              ? 'Preparando gafas…'
              : recording.stopping
                ? 'Guardando vídeo…'
                : recording.recording
                  ? 'Grabando recorrido'
                  : damageVideoUri
                    ? 'Vídeo 360 guardado'
                    : 'Listo para grabar'}
          </Text>
          <Text style={styles.sheetMeta}>
            {recording.recording && !recording.starting
              ? usingRayban
                ? recording.stopping
                  ? 'Finalizando grabación…'
                  : 'Cámara de las gafas · pulsa para parar'
                : orbit.complete
                  ? 'Vuelta completa'
                  : orbit.tracking
                    ? 'Giro del teléfono'
                    : 'Mantén el coche centrado'
              : usingRayban
                ? recording.starting
                  ? 'Abriendo stream…'
                  : streamReady
                    ? 'Preview gafas · pulsa para grabar'
                    : 'Esperando stream de las gafas'
                : 'Con audio · mide el giro'}
          </Text>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.controls}>
          {usingRayban ? (
            <View style={styles.sideControl} />
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: torch, disabled: busy }}
              disabled={busy}
              onPress={() => setTorch((current) => !current)}
              style={styles.sideControl}
            >
              <Text style={[styles.sideLabel, torch ? styles.sideLabelOn : null]}>
                {torch ? 'Luz on' : 'Luz'}
              </Text>
            </Pressable>
          )}

          <Pressable
            accessibilityLabel={busy ? 'Detener grabación' : 'Empezar vídeo 360'}
            accessibilityRole="button"
            disabled={!shutterReady || Boolean(recording.pendingUri)}
            onPress={() => {
              recording.toggle();
            }}
            style={({ pressed }) => [
              styles.shutter,
              busy ? styles.shutterRecording : null,
              pressed ? styles.shutterPressed : null,
              !shutterReady ? styles.shutterDisabled : null,
            ]}
          >
            {busy ? <View style={styles.stopIcon} /> : null}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !canContinue || busy }}
            disabled={!canContinue || busy}
            onPress={() => router.push('/informe/flancos')}
            style={styles.sideControl}
          >
            <Text style={[styles.sideLabel, canContinue && !busy ? styles.sideLabelOn : null]}>
              Continuar
            </Text>
          </Pressable>
        </View>
      </View>

      {recording.pendingUri ? (
        <View style={styles.review}>
          <VideoReview uri={recording.pendingUri} />
          <View style={[styles.reviewBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Text style={styles.reviewTitle}>¿Usar este vídeo 360?</Text>
            <View style={styles.reviewActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => recording.discardReview()}
                style={styles.ghost}
              >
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
