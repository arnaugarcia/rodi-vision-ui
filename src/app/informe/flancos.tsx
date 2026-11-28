import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { promptFlanco, promptFlancosMap } from '@/capture/application/stepPrompts';
import { useCapture } from '@/capture/composition/CaptureProvider';
import { useStepCapture } from '@/capture/composition/useStepCapture';
import { useStepVoiceGuide } from '@/capture/composition/useStepVoiceGuide';
import { CaptureError } from '@/capture/domain/types';
import { BrandMark } from '@/components/BrandMark';
import { CarDiagram } from '@/components/CarDiagram';
import { PrimaryButton } from '@/components/PrimaryButton';
import { StepHeader } from '@/components/StepHeader';
import { TireGuide } from '@/components/TireGuide';
import { getInspectionServices } from '@/inspection/composition/createInspectionServices';
import { InspectionError } from '@/inspection/domain/model/InspectionError';
import { labelMissingFields } from '@/inspection/domain/model/missingFieldLabels';
import { useInforme } from '@/state/informe';
import { TIRES, type TireId } from '@/tires';
import { colors, space } from '@/theme';

export default function FlancosScreen() {
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const { width: windowWidth } = useWindowDimensions();
  const {
    tirePhotos,
    setTirePhoto,
    tiresComplete,
    vehicle,
    tyreIds,
    tireAnalyses,
    setTireAnalysis,
  } = useInforme();
  const { captureFor, phone, deviceName } = useCapture();
  const capturePort = captureFor('photo');
  const usingRayban = capturePort.source === 'rayban';
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [activeId, setActiveId] = useState<TireId | null>(null);
  const [ready, setReady] = useState(false);
  const [torch, setTorch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [pendingUri, setPendingUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);
  const pendingRef = useRef<string | null>(null);
  const activeIdRef = useRef<TireId | null>(null);

  useEffect(() => {
    busyRef.current = busy;
    pendingRef.current = pendingUri;
    activeIdRef.current = activeId;
  }, [busy, pendingUri, activeId]);

  const activeTire = useMemo(
    () => TIRES.find((tire) => tire.id === activeId) ?? null,
    [activeId],
  );

  const usesApi = Boolean(vehicle);
  const completedMap = useMemo(() => {
    const map: Partial<Record<TireId, boolean>> = {};
    for (const tire of TIRES) {
      map[tire.id] = usesApi
        ? Boolean(tireAnalyses[tire.id]?.complete)
        : Boolean(tirePhotos[tire.id]);
    }
    return map;
  }, [usesApi, tireAnalyses, tirePhotos]);

  const partialMap = useMemo(() => {
    const map: Partial<Record<TireId, boolean>> = {};
    for (const tire of TIRES) {
      const analysis = tireAnalyses[tire.id];
      map[tire.id] = Boolean(analysis && !analysis.complete);
    }
    return map;
  }, [tireAnalyses]);

  const doneCount = TIRES.filter((tire) => completedMap[tire.id]).length;
  const activeAnalysis = activeId ? tireAnalyses[activeId] : undefined;
  const activeMissingHint =
    activeAnalysis && !activeAnalysis.complete && activeAnalysis.missing.length > 0
      ? `Falta: ${labelMissingFields(activeAnalysis.missing)}. Otra foto del flanco.`
      : null;
  const diagramWidth = Math.min(windowWidth - space.screen * 2 - 120, 300);

  useEffect(() => {
    if (usingRayban || !activeId) {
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
        throw new CaptureError('Vídeo no disponible en flancos.', 'UNSUPPORTED');
      },
      stopRecording: () => undefined,
    });

    return () => {
      phone.bindController(null);
    };
  }, [phone, usingRayban, activeId, ready]);

  const openTire = (id: TireId) => {
    setError(null);
    setPendingUri(null);
    setActiveId(id);
    setReady(false);
  };

  const closeCamera = () => {
    setActiveId(null);
    setPendingUri(null);
    setTorch(false);
    setError(null);
  };

  const capture = useCallback(async () => {
    if (busyRef.current || pendingRef.current || !activeIdRef.current) {
      return;
    }
    if (!usingRayban && (!cameraRef.current || !ready)) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (usingRayban) {
        await capturePort.ensureReady();
      }
      const media = await capturePort.takePhoto();
      setPendingUri(media.uri);
    } catch (cause) {
      const message =
        cause instanceof CaptureError
          ? cause.message
          : cause instanceof Error
            ? cause.message
            : 'No se ha podido hacer la foto. Inténtalo de nuevo.';
      setError(message);
    } finally {
      setBusy(false);
    }
  }, [capturePort, usingRayban, ready]);

  useStepCapture({
    stepId: activeId ? `flanco-${activeId}` : 'flancos',
    enabled: Boolean(activeId) && !pendingUri,
    onShortPress: capture,
  });

  useStepVoiceGuide({
    promptKey: activeId ? `flanco-${activeId}` : 'flancos-map',
    text: activeId ? promptFlanco(activeId) : promptFlancosMap(),
    enabled: !pendingUri,
  });

  const advanceAfterTire = (savedId: TireId, nextCompleted: Partial<Record<TireId, boolean>>) => {
    const remaining = TIRES.find((tire) => tire.id !== savedId && !nextCompleted[tire.id]);
    if (remaining) {
      setActiveId(remaining.id);
      setReady(false);
      setError(null);
    } else {
      closeCamera();
    }
  };

  const savePending = async () => {
    if (!pendingUri || !activeId || analyzing) {
      return;
    }
    const savedId = activeId;
    const savedUri = pendingUri;
    const apiTyreId = tyreIds[savedId];

    if (vehicle?.id && apiTyreId) {
      setAnalyzing(true);
      setError(null);
      try {
        const result = await getInspectionServices().analyzeSidewall.execute({
          vehicleId: vehicle.id,
          tyreId: apiTyreId,
          photoUri: savedUri,
        });
        setTireAnalysis(savedId, result);
        setTirePhoto(savedId, savedUri);
        setPendingUri(null);

        if (!result.complete) {
          const missingLabel = labelMissingFields(result.missing);
          setError(
            missingLabel
              ? `Aún falta: ${missingLabel}. Haz otra foto del mismo flanco.`
              : 'Datos incompletos. Haz otra foto del mismo flanco.',
          );
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          return;
        }

        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const nextCompleted = { ...completedMap, [savedId]: true };
        advanceAfterTire(savedId, nextCompleted);
      } catch (cause) {
        const message =
          cause instanceof InspectionError
            ? cause.message
            : 'No se ha podido analizar el flanco. Inténtalo de nuevo.';
        setError(message);
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } finally {
        setAnalyzing(false);
      }
      return;
    }

    setTirePhoto(savedId, savedUri);
    setPendingUri(null);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    advanceAfterTire(savedId, { ...completedMap, [savedId]: true });
  };

  if (activeId && activeTire) {
    if (!usingRayban) {
      if (!permission) {
        return <View style={styles.cameraScreen} />;
      }

      if (!permission.granted) {
        return (
          <View style={[styles.permissionScreen, { paddingTop: insets.top + 24 }]}>
            <BrandMark variant="yellow" width={240} />
            <View style={styles.permissionCopy}>
              <Text style={styles.permissionKicker}>Paso 3 de 4</Text>
              <Text style={styles.permissionTitle}>Flanco {activeTire.short}</Text>
              <Text style={styles.permissionBody}>
                Necesitamos la cámara para fotografiar el flanco de cada neumático.
              </Text>
            </View>
            <View style={[styles.permissionActions, { paddingBottom: Math.max(insets.bottom, 16) }]}>
              {permission.canAskAgain ? (
                <PrimaryButton label="Permitir cámara" onPress={() => void requestPermission()} />
              ) : (
                <PrimaryButton label="Abrir ajustes" onPress={() => void Linking.openSettings()} />
              )}
              <Pressable accessibilityRole="button" onPress={closeCamera}>
                <Text style={styles.permissionBack}>Volver al esquema</Text>
              </Pressable>
            </View>
          </View>
        );
      }
    }

    const shutterDisabled = busy || (!usingRayban && !ready);

    return (
      <View style={styles.cameraScreen}>
        {usingRayban ? (
          <View style={[styles.glassesStage, { paddingTop: insets.top + 120 }]}>
            <Text style={styles.glassesTitle}>{activeTire.label}</Text>
            <Text style={styles.glassesBody}>
              Mira el flanco con las gafas{deviceName ? ` (${deviceName})` : ''} y pulsa el botón de
              captura.
            </Text>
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

        {!pendingUri && !usingRayban ? <TireGuide /> : null}

        <View style={[styles.sketchHeader, { paddingTop: insets.top + 10 }]}>
          <View style={styles.headerCard}>
            <CarDiagram
              compact
              width={118}
              photos={tirePhotos}
              completed={completedMap}
              partial={partialMap}
              activeId={activeId}
            />
            <View style={styles.headerCopy}>
              <Text style={styles.headerKicker}>Paso 3 · flanco</Text>
              <Text style={styles.headerTitle}>{activeTire.label}</Text>
              <Text style={styles.headerBody}>
                {activeMissingHint
                  ? activeMissingHint
                  : usingRayban
                    ? 'Botón de captura en las gafas'
                    : 'Centra el flanco en el círculo'}
              </Text>
            </View>
          </View>
          <Pressable accessibilityRole="button" hitSlop={12} onPress={closeCamera}>
            <Text style={styles.headerBack}>Esquema</Text>
          </Pressable>
        </View>

        <View style={[styles.sketchFooter, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.footerRow}>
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
              accessibilityLabel={`Fotografiar ${activeTire.label}`}
              accessibilityRole="button"
              disabled={shutterDisabled}
              onPress={() => void capture()}
              style={({ pressed }) => [
                styles.shutter,
                pressed ? styles.shutterPressed : null,
                shutterDisabled ? styles.shutterDisabled : null,
              ]}
            />
            <View style={styles.sideControl}>
              <Text style={styles.sideLabel}>{doneCount}/4</Text>
            </View>
          </View>
        </View>

        {pendingUri ? (
          <View style={styles.review}>
            <Image contentFit="contain" source={{ uri: pendingUri }} style={styles.reviewImage} />
            <View style={[styles.reviewBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
              <Text style={styles.reviewTitle}>¿Guardar flanco {activeTire.short}?</Text>
              {error ? <Text style={styles.error}>{error}</Text> : null}
              {analyzing ? (
                <View style={styles.analyzing}>
                  <ActivityIndicator color={colors.yellow} />
                  <Text style={styles.analyzingLabel}>Analizando flanco…</Text>
                </View>
              ) : (
                <View style={styles.reviewActions}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setError(null);
                      setPendingUri(null);
                    }}
                    style={styles.ghost}
                  >
                    <Text style={styles.ghostLabel}>Repetir</Text>
                  </Pressable>
                  <View style={styles.reviewPrimary}>
                    <PrimaryButton label="Guardar" onPress={() => void savePending()} />
                  </View>
                </View>
              )}
            </View>
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.mapScreen}>
      <StepHeader
        stepIndex={2}
        title="Flancos de neumáticos"
        onBack={() => router.back()}
      />
      <ScrollView
        contentContainerStyle={styles.mapContent}
        contentInsetAdjustmentBehavior="automatic"
      >
        <Text style={styles.lead}>Fotografía el flanco de las 4 ruedas.</Text>
        <Text style={styles.body}>
          Puede hacer falta más de una foto por neumático hasta leer talla completa (ancho, perfil,
          R y llanta).
        </Text>

        <View style={styles.diagramCard}>
          <View style={styles.diagramRow}>
            <Text style={styles.diagramSide}>Morro</Text>
            <CarDiagram
              width={diagramWidth}
              photos={tirePhotos}
              completed={completedMap}
              partial={partialMap}
              activeId={activeId}
              onSelect={openTire}
            />
            <Text style={styles.diagramSide}>Trasera</Text>
          </View>
          <Text style={styles.diagramHint}>Arriba = derecho · Abajo = izquierdo</Text>
        </View>

        <View style={styles.list}>
          {TIRES.map((tire) => {
            const done = Boolean(completedMap[tire.id]);
            const analysis = tireAnalyses[tire.id];
            const isPartial = analysis != null && !analysis.complete;
            const missingLabel =
              analysis != null && !analysis.complete && analysis.missing.length > 0
                ? labelMissingFields(analysis.missing)
                : null;
            return (
              <Pressable
                key={tire.id}
                accessibilityRole="button"
                onPress={() => openTire(tire.id)}
                style={[
                  styles.row,
                  done ? styles.rowDone : null,
                  isPartial ? styles.rowPartial : null,
                ]}
              >
                <View
                  style={[
                    styles.dot,
                    done ? styles.dotDone : null,
                    isPartial ? styles.dotPartial : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.dotLabel,
                      done ? styles.dotLabelDone : null,
                      isPartial ? styles.dotLabelPartial : null,
                    ]}
                  >
                    {tire.short}
                  </Text>
                </View>
                <View style={styles.rowCopy}>
                  <Text style={styles.rowTitle}>{tire.label}</Text>
                  <Text style={styles.rowMeta}>
                    {done
                      ? 'Datos completos'
                      : missingLabel
                        ? `Falta: ${missingLabel}`
                        : 'Pendiente'}
                  </Text>
                </View>
                <Text style={styles.rowAction}>
                  {done ? 'Repetir' : isPartial ? 'Otra foto' : 'Foto'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <PrimaryButton
          label={tiresComplete ? 'Continuar' : `Faltan ${4 - doneCount}`}
          disabled={!tiresComplete}
          onPress={() => router.push('/informe/envio')}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mapScreen: {
    backgroundColor: colors.canvas,
    flex: 1,
  },
  mapContent: {
    gap: 12,
    padding: space.screen,
    paddingBottom: 24,
  },
  lead: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: '700',
  },
  body: {
    color: colors.muted,
    fontSize: 17,
  },
  diagramCard: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderCurve: 'continuous',
    borderRadius: 20,
    borderWidth: 1,
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 16,
  },
  diagramRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  diagramSide: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    textAlign: 'center',
    textTransform: 'uppercase',
    width: 48,
  },
  diagramHint: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  list: {
    gap: 8,
    marginTop: 4,
  },
  row: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderCurve: 'continuous',
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  rowDone: {
    borderColor: colors.success,
  },
  rowPartial: {
    borderColor: colors.yellow,
  },
  dot: {
    alignItems: 'center',
    backgroundColor: colors.canvas,
    borderColor: colors.ink,
    borderCurve: 'continuous',
    borderRadius: 18,
    borderWidth: 2,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  dotDone: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  dotPartial: {
    backgroundColor: colors.yellow,
    borderColor: colors.ink,
  },
  dotLabel: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: '800',
  },
  dotLabelDone: {
    color: colors.white,
  },
  dotLabelPartial: {
    color: colors.ink,
  },
  rowCopy: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: '700',
  },
  rowMeta: {
    color: colors.muted,
    fontSize: 15,
  },
  rowAction: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  footer: {
    paddingHorizontal: space.screen,
    paddingTop: 8,
  },
  cameraScreen: {
    backgroundColor: colors.ink,
    flex: 1,
  },
  camera: {
    flex: 1,
  },
  glassesStage: {
    alignItems: 'center',
    flex: 1,
    gap: 12,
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
  sketchHeader: {
    gap: 10,
    left: 0,
    paddingHorizontal: space.screen,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 2,
  },
  headerCard: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderCurve: 'continuous',
    borderRadius: 16,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  headerKicker: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  headerTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: '800',
  },
  headerBody: {
    color: colors.muted,
    fontSize: 15,
  },
  headerBack: {
    alignSelf: 'flex-start',
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  sketchFooter: {
    bottom: 0,
    left: 0,
    paddingHorizontal: space.screen,
    paddingTop: 12,
    position: 'absolute',
    right: 0,
    zIndex: 2,
  },
  footerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sideControl: {
    alignItems: 'center',
    minWidth: 72,
    paddingVertical: 12,
  },
  sideLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 16,
    fontWeight: '700',
  },
  sideLabelOn: {
    color: colors.yellow,
  },
  shutter: {
    backgroundColor: colors.white,
    borderColor: colors.yellow,
    borderCurve: 'continuous',
    borderRadius: 40,
    borderWidth: 4,
    height: 80,
    width: 80,
  },
  shutterPressed: {
    backgroundColor: colors.yellow,
  },
  shutterDisabled: {
    opacity: 0.45,
  },
  error: {
    color: colors.yellow,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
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
  analyzing: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    minHeight: 56,
  },
  analyzingLabel: {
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
