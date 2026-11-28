import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { promptMatricula } from '@/capture/application/stepPrompts';
import { useCapture } from '@/capture/composition/CaptureProvider';
import { useStepCapture } from '@/capture/composition/useStepCapture';
import { useStepVoiceGuide } from '@/capture/composition/useStepVoiceGuide';
import { CaptureError } from '@/capture/domain/types';
import { BrandMark } from '@/components/BrandMark';
import { PlateMask } from '@/components/PlateMask';
import { PrimaryButton } from '@/components/PrimaryButton';
import { StepTrack } from '@/components/StepTrack';
import { getInspectionServices } from '@/inspection/composition/createInspectionServices';
import { InspectionError } from '@/inspection/domain/model/InspectionError';
import { isPlausiblePlate, normalizePlate } from '@/inspection/domain/model/Plate';
import { useInforme } from '@/state/informe';
import { colors, space } from '@/theme';

export default function MatriculaScreen() {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { plateUri, applyVehicleRegistration } = useInforme();
  const { deviceName, captureFor, phone } = useCapture();
  const capture = captureFor('photo');
  const usingRayban = capture.source === 'rayban';

  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [torch, setTorch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [pendingUri, setPendingUri] = useState<string | null>(null);
  const [plateDraft, setPlateDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);
  const pendingRef = useRef<string | null>(null);

  useEffect(() => {
    busyRef.current = busy;
    pendingRef.current = pendingUri;
  }, [busy, pendingUri]);

  useEffect(() => {
    if (usingRayban) {
      phone.bindController(null);
      return;
    }

    phone.bindController({
      takePicture: async () => {
        const picture = await cameraRef.current?.takePictureAsync({ quality: 0.8 });
        if (!picture?.uri) {
          throw new CaptureError('No se ha podido guardar la foto.', 'CAPTURE_FAILED');
        }
        return picture.uri;
      },
      startRecording: async () => {
        throw new CaptureError('Vídeo no disponible en matrícula.', 'UNSUPPORTED');
      },
      stopRecording: () => undefined,
    });

    return () => {
      phone.bindController(null);
    };
  }, [phone, usingRayban, ready]);

  const capturePhoto = useCallback(async () => {
    if (busyRef.current || pendingRef.current) {
      return;
    }
    if (!usingRayban && (!ready || !permission?.granted)) {
      return;
    }

    setBusy(true);
    setError(null);
    setPlateDraft('');
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (usingRayban) {
        await capture.ensureReady();
      }
      const media = await capture.takePhoto();
      setPendingUri(media.uri);
      setBusy(false);
      setOcrBusy(true);
      try {
        const plate = await getInspectionServices().recognizePlate.execute(media.uri);
        setPlateDraft(plate);
      } catch (cause) {
        setError(
          cause instanceof InspectionError
            ? cause.message
            : 'No se ha podido leer la matrícula. Escríbela a mano.',
        );
      } finally {
        setOcrBusy(false);
      }
    } catch (cause) {
      const message =
        cause instanceof CaptureError
          ? cause.message
          : cause instanceof Error
            ? cause.message
            : 'No se ha podido hacer la foto. Inténtalo de nuevo.';
      setError(message);
      setBusy(false);
    }
  }, [capture, usingRayban, ready, permission?.granted]);

  useStepCapture({
    stepId: 'matricula',
    enabled: !pendingUri,
    onShortPress: capturePhoto,
  });

  useStepVoiceGuide({
    promptKey: 'matricula',
    text: promptMatricula(),
    enabled: !pendingUri,
  });

  const savePending = async () => {
    if (!pendingUri || registering || ocrBusy) {
      return;
    }
    const plate = normalizePlate(plateDraft);
    if (!isPlausiblePlate(plate)) {
      setError('Revisa la matrícula (ej. 1234ABC) antes de confirmar.');
      return;
    }
    setRegistering(true);
    setError(null);
    try {
      const registered = await getInspectionServices().registerVehicle.execute({ plate });
      applyVehicleRegistration(registered, pendingUri);
      setPendingUri(null);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push('/informe/danos');
    } catch (cause) {
      const message =
        cause instanceof InspectionError
          ? cause.message
          : 'No se ha podido registrar el vehículo. Revisa la matrícula o inténtalo de nuevo.';
      setError(message);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setRegistering(false);
    }
  };

  if (!usingRayban) {
    if (!permission) {
      return <View style={styles.permissionScreen} />;
    }

    if (!permission.granted) {
      return (
        <View style={[styles.permissionScreen, { paddingTop: insets.top + 24 }]}>
          <BrandMark variant="yellow" width={240} />
          <View style={styles.permissionCopy}>
            <Text style={styles.permissionKicker}>Paso 1 de 4</Text>
            <Text style={styles.permissionTitle}>Matrícula</Text>
            <Text style={styles.permissionBody}>
              Rodi Vision necesita la cámara para fotografiar la matrícula del vehículo.
            </Text>
          </View>
          <View style={[styles.permissionActions, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            {permission.canAskAgain ? (
              <PrimaryButton label="Permitir cámara" onPress={() => void requestPermission()} />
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

  return (
    <View style={styles.screen}>
      {usingRayban ? (
        <View style={[styles.glassesStage, { paddingTop: insets.top + 88 }]}>
          <Text style={styles.glassesTitle}>Captura con Ray-Ban Meta</Text>
          <Text style={styles.glassesBody}>
            Mira la matrícula con las gafas{deviceName ? ` (${deviceName})` : ''}. No hace falta la
            cámara del teléfono.
          </Text>
          <View style={styles.glassesGuide}>
            <Text style={styles.glassesGuideLabel}>Plantilla mental</Text>
            <Text style={styles.glassesGuideHint}>Placa EU · 520 × 110</Text>
          </View>
        </View>
      ) : focused && !pendingUri ? (
        <CameraView
          ref={cameraRef}
          facing="back"
          enableTorch={torch}
          mode="picture"
          style={styles.camera}
          onCameraReady={() => setReady(true)}
        />
      ) : (
        <View style={styles.camera} />
      )}

      {!pendingUri && !usingRayban ? <PlateMask /> : null}

      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <View style={styles.brandChip}>
          <BrandMark variant="yellow" width={150} />
        </View>
        <View style={styles.topRow}>
          <Pressable accessibilityRole="button" hitSlop={12} onPress={() => router.back()}>
            <Text style={styles.topAction}>Atrás</Text>
          </Pressable>
          <Text style={styles.kicker}>Paso 1 de 4</Text>
        </View>
        <Text style={styles.title}>Matrícula</Text>
        <Text style={styles.subtitle}>
          {usingRayban
            ? 'Si Meta AI pide permiso de cámara, concédelo y vuelve aquí. Luego pulsa el botón de captura de las gafas.'
            : 'Encaja la placa dentro de la plantilla.'}
        </Text>
        <StepTrack current={0} onDark />
      </View>

      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>
            {plateUri ? 'Matrícula capturada' : usingRayban ? 'Listo con gafas' : 'Alinea y dispara'}
          </Text>
          <Text style={styles.sheetMeta}>
            {usingRayban ? 'Ray-Ban Meta' : 'Cámara del teléfono'}
          </Text>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.controls}>
          {usingRayban ? (
            <View style={styles.sideControl} />
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: torch }}
              onPress={() => setTorch((current) => !current)}
              style={styles.sideControl}
            >
              <Text style={[styles.sideLabel, torch ? styles.sideLabelOn : null]}>
                {torch ? 'Luz on' : 'Luz'}
              </Text>
            </Pressable>
          )}
          <Pressable
            accessibilityLabel="Fotografiar matrícula"
            accessibilityRole="button"
            disabled={busy || (!usingRayban && !ready)}
            onPress={() => void capturePhoto()}
            style={({ pressed }) => [
              styles.shutter,
              pressed ? styles.shutterPressed : null,
              busy || (!usingRayban && !ready) ? styles.shutterDisabled : null,
            ]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !plateUri }}
            disabled={!plateUri}
            onPress={() => router.push('/informe/danos')}
            style={styles.sideControl}
          >
            <Text style={[styles.sideLabel, plateUri ? styles.sideLabelOn : null]}>Continuar</Text>
          </Pressable>
        </View>
      </View>

      {pendingUri ? (
        <View style={styles.review}>
          <Image contentFit="contain" source={{ uri: pendingUri }} style={styles.reviewImage} />
          <View style={[styles.reviewBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Text style={styles.reviewTitle}>Matrícula leída en el dispositivo</Text>
            <Text style={styles.reviewHint}>Solo se envía el texto; la foto no sale del teléfono.</Text>
            {ocrBusy ? (
              <View style={styles.registering}>
                <ActivityIndicator color={colors.yellow} />
                <Text style={styles.registeringLabel}>Leyendo matrícula…</Text>
              </View>
            ) : (
              <TextInput
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={8}
                onChangeText={(value) => setPlateDraft(normalizePlate(value))}
                placeholder="1234ABC"
                placeholderTextColor="rgba(255,255,255,0.35)"
                style={styles.plateInput}
                value={plateDraft}
              />
            )}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {registering ? (
              <View style={styles.registering}>
                <ActivityIndicator color={colors.yellow} />
                <Text style={styles.registeringLabel}>Registrando vehículo…</Text>
              </View>
            ) : (
              <View style={styles.reviewActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setError(null);
                    setPlateDraft('');
                    setOcrBusy(false);
                    setPendingUri(null);
                  }}
                  style={styles.ghost}
                >
                  <Text style={styles.ghostLabel}>Repetir</Text>
                </Pressable>
                <View style={styles.reviewPrimary}>
                  <PrimaryButton
                    label="Confirmar"
                    onPress={() => void savePending()}
                    disabled={ocrBusy || !isPlausiblePlate(plateDraft)}
                  />
                </View>
              </View>
            )}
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
  glassesStage: {
    alignItems: 'center',
    flex: 1,
    gap: 14,
    justifyContent: 'center',
    paddingHorizontal: space.screen,
  },
  glassesTitle: {
    color: colors.yellow,
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
  },
  glassesBody: {
    color: colors.white,
    fontSize: 17,
    textAlign: 'center',
  },
  glassesGuide: {
    alignItems: 'center',
    borderColor: 'rgba(255,255,255,0.28)',
    borderCurve: 'continuous',
    borderRadius: 16,
    borderStyle: 'dashed',
    borderWidth: 2,
    gap: 4,
    marginTop: 12,
    paddingHorizontal: 28,
    paddingVertical: 22,
  },
  glassesGuideLabel: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '700',
  },
  glassesGuideHint: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    fontWeight: '600',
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
    backgroundColor: colors.white,
    borderColor: colors.scan,
    borderCurve: 'continuous',
    borderRadius: 37,
    borderWidth: 4,
    height: 74,
    width: 74,
  },
  shutterPressed: {
    backgroundColor: colors.scan,
  },
  shutterDisabled: {
    opacity: 0.45,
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
  reviewImage: {
    flex: 1,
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
  reviewHint: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 14,
    fontWeight: '500',
    marginTop: -6,
  },
  plateInput: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderColor: 'rgba(255,255,255,0.22)',
    borderCurve: 'continuous',
    borderRadius: 12,
    borderWidth: 1,
    color: colors.white,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 3,
    paddingHorizontal: 16,
    paddingVertical: 14,
    textAlign: 'center',
  },
  registering: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    minHeight: 56,
  },
  registeringLabel: {
    color: colors.white,
    fontSize: 17,
    fontWeight: '600',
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
