import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/PrimaryButton';
import { StepHeader } from '@/components/StepHeader';
import { type InspectionReport } from '@/inspection/domain/model/Report';
import { useInforme } from '@/state/informe';
import { TIRES } from '@/tires';
import { colors, space } from '@/theme';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEmail(value: string) {
  return EMAIL_PATTERN.test(value.trim());
}

function analysisStatusLabel(status: string) {
  switch (status.toLowerCase()) {
    case 'pending':
      return 'En cola…';
    case 'processing':
      return 'Analizando vídeo (Whisper)…';
    case 'analyzed':
      return 'Análisis listo';
    case 'ready':
      return 'Informe listo';
    case 'failed':
      return 'Ha fallado';
    default:
      return status;
  }
}

function walkaroundLabel(phase: string, status: InspectionReport | null) {
  switch (phase) {
    case 'uploading':
      return 'Subiendo el vídeo 360…';
    case 'analyzing':
      return status
        ? analysisStatusLabel(status.status)
        : 'Vídeo enviado; analizando en el servidor…';
    case 'analyzed':
      return 'Análisis listo — puedes generar el informe';
    case 'generating':
      return status?.status.toLowerCase() === 'ready'
        ? 'Informe listo'
        : 'Generando PDF y enviando…';
    case 'ready':
      return 'Informe listo';
    case 'failed':
      return 'La subida, el análisis o el informe han fallado';
    default:
      return 'El vídeo 360 aún no se ha enviado';
  }
}

export default function EnvioScreen() {
  const insets = useSafeAreaInsets();
  const {
    plateUri,
    damageVideoUri,
    tirePhotos,
    vehicle,
    walkaroundUpload,
    retryWalkaroundUpload,
    generateWalkaroundReport,
    reset,
  } = useInforme();
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const celebratedReadyRef = useRef(false);

  const tireCount = TIRES.filter((tire) => Boolean(tirePhotos[tire.id])).length;
  const emailOk = isValidEmail(email);
  const showEmailError = touched && email.trim().length > 0 && !emailOk;
  const phase = walkaroundUpload.phase;
  const reportStatus = walkaroundUpload.status;
  const error = localError ?? walkaroundUpload.error;
  const analyzing = phase === 'uploading' || phase === 'analyzing';
  const generating = phase === 'generating';
  const inFlight = analyzing || generating;
  const canRetryGenerate =
    phase === 'failed' &&
    Boolean(walkaroundUpload.reportId) &&
    Boolean(reportStatus?.canGenerateReport || reportStatus?.status.toLowerCase() === 'analyzed');
  const canRetryUpload =
    Boolean(damageVideoUri) && Boolean(vehicle?.id) && phase === 'failed' && !canRetryGenerate;
  const canGenerate = phase === 'analyzed';

  useEffect(() => {
    if (phase !== 'ready' || celebratedReadyRef.current) {
      return;
    }
    celebratedReadyRef.current = true;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [phase]);

  const finish = () => {
    reset();
    router.replace('/');
  };

  const sendReport = () => {
    setTouched(true);
    setLocalError(null);
    const recipient = email.trim();
    generateWalkaroundReport(emailOk ? recipient : undefined);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const retryUpload = () => {
    setTouched(true);
    setLocalError(null);
    retryWalkaroundUpload();
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  if (phase === 'ready') {
    const findings = reportStatus?.findings?.length ?? 0;
    const destination = reportStatus?.emailTo || email.trim() || 'el servidor';
    return (
      <View style={styles.screen}>
        <StepHeader stepIndex={3} title="Informe enviado" onBack={finish} />
        <View style={styles.content}>
          <Text style={styles.lead}>Listo</Text>
          <Text style={styles.body}>
            El informe se ha procesado
            {destination !== 'el servidor' ? ` y se enviará a ${destination}` : ''}
            {reportStatus?.pdfReady ? ' (PDF generado)' : ''}.
          </Text>
          {vehicle?.plate || vehicle?.brand ? (
            <Text style={styles.meta}>
              {[vehicle?.plate, vehicle?.brand, vehicle?.model].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
          {findings > 0 ? (
            <Text style={styles.meta}>{findings} hallazgo(s) detectado(s) en el vídeo.</Text>
          ) : null}
        </View>
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <PrimaryButton label="Volver al inicio" onPress={finish} />
        </View>
      </View>
    );
  }

  const findingsCount = reportStatus?.findings?.length ?? 0;

  return (
    <View style={styles.screen}>
      <StepHeader stepIndex={3} title="Enviar informe" onBack={() => router.back()} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <View style={styles.content}>
          <Text style={styles.lead}>Vídeo 360 e informe</Text>
          <Text style={styles.body}>
            El vídeo se analiza al confirmarlo en daños. Aquí generas el PDF y el email cuando el
            análisis esté listo.
          </Text>

          {vehicle?.plate || vehicle?.brand ? (
            <Text style={styles.meta}>
              {[vehicle?.plate, vehicle?.brand, vehicle?.model].filter(Boolean).join(' · ')}
            </Text>
          ) : null}

          <View style={styles.summary}>
            <Text style={styles.summaryTitle}>{walkaroundLabel(phase, reportStatus)}</Text>
            {phase === 'analyzed' && findingsCount > 0 ? (
              <Text style={styles.summaryMeta}>{findingsCount} hallazgo(s) en el análisis.</Text>
            ) : null}
            <View style={styles.thumbs}>
              {plateUri ? (
                <Image contentFit="cover" source={{ uri: plateUri }} style={styles.thumb} />
              ) : null}
              {damageVideoUri ? (
                <View style={styles.chip}>
                  <Text style={styles.chipLabel}>360°</Text>
                </View>
              ) : null}
              <View style={styles.chip}>
                <Text style={styles.chipLabel}>{tireCount}/4</Text>
              </View>
            </View>
          </View>

          {(canGenerate || canRetryGenerate || canRetryUpload) && !generating ? (
            <View style={styles.field}>
              <Text style={styles.label}>Email (opcional)</Text>
              <TextInput
                accessibilityLabel="Email del cliente"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                keyboardType="email-address"
                onBlur={() => setTouched(true)}
                onChangeText={(value) => {
                  setEmail(value);
                  if (localError) {
                    setLocalError(null);
                  }
                }}
                placeholder="cliente@email.com"
                placeholderTextColor={colors.disabledText}
                style={[styles.input, showEmailError ? styles.inputError : null]}
                textContentType="emailAddress"
                value={email}
              />
              {showEmailError ? (
                <Text style={styles.fieldError}>Introduce un email válido.</Text>
              ) : null}
            </View>
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}
          {!vehicle?.id ? (
            <Text style={styles.fieldError}>
              No hay vehículo registrado. Vuelve al paso de matrícula.
            </Text>
          ) : null}
          {!damageVideoUri ? (
            <Text style={styles.fieldError}>Falta el vídeo 360 del paso de daños.</Text>
          ) : null}
        </View>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          {inFlight ? (
            <View style={styles.sending}>
              <ActivityIndicator color={colors.ink} />
              <Text style={styles.sendingLabel}>{walkaroundLabel(phase, reportStatus)}</Text>
            </View>
          ) : null}
          {canGenerate || canRetryGenerate ? (
            <PrimaryButton
              label={canRetryGenerate ? 'Reintentar informe' : 'Generar y enviar informe'}
              onPress={sendReport}
            />
          ) : null}
          {canRetryUpload ? (
            <PrimaryButton label="Reintentar subida del vídeo" onPress={retryUpload} />
          ) : null}
          {phase === 'idle' && damageVideoUri ? (
            <PrimaryButton
              label="Analizar vídeo ahora"
              onPress={() => {
                setLocalError(null);
                retryWalkaroundUpload();
              }}
            />
          ) : null}
          <Pressable accessibilityRole="button" onPress={finish} style={styles.skip}>
            <Text style={styles.skipLabel}>
              {inFlight ? 'Continuar en segundo plano' : 'Terminar sin enviar'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.canvas,
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    flex: 1,
    gap: 12,
    padding: space.screen,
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
  meta: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '600',
  },
  field: {
    gap: 8,
    marginTop: 8,
  },
  label: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  input: {
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderCurve: 'continuous',
    borderRadius: 14,
    borderWidth: 1,
    color: colors.ink,
    fontSize: 17,
    minHeight: 56,
    paddingHorizontal: 16,
  },
  inputError: {
    borderColor: colors.danger,
  },
  fieldError: {
    color: colors.danger,
    fontSize: 15,
    fontWeight: '600',
  },
  summary: {
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderCurve: 'continuous',
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
    marginTop: 8,
    padding: 16,
  },
  summaryTitle: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: '600',
  },
  summaryMeta: {
    color: colors.muted,
    fontSize: 15,
  },
  thumbs: {
    flexDirection: 'row',
    gap: 8,
  },
  thumb: {
    borderCurve: 'continuous',
    borderRadius: 12,
    height: 72,
    width: 72,
  },
  chip: {
    alignItems: 'center',
    backgroundColor: colors.ink,
    borderCurve: 'continuous',
    borderRadius: 12,
    height: 72,
    justifyContent: 'center',
    width: 72,
  },
  chipLabel: {
    color: colors.yellow,
    fontSize: 17,
    fontWeight: '800',
  },
  error: {
    color: colors.danger,
    fontSize: 15,
    fontWeight: '600',
  },
  footer: {
    gap: 12,
    paddingHorizontal: space.screen,
    paddingTop: 12,
  },
  sending: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
    minHeight: 56,
  },
  sendingLabel: {
    color: colors.ink,
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  skip: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  skipLabel: {
    color: colors.muted,
    fontSize: 17,
    fontWeight: '600',
  },
});
