import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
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
import { getInspectionServices } from '@/inspection/composition/createInspectionServices';
import { InspectionError } from '@/inspection/domain/model/InspectionError';
import { type InspectionReport } from '@/inspection/domain/model/Report';
import { useInforme } from '@/state/informe';
import { TIRES } from '@/tires';
import { colors, space } from '@/theme';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEmail(value: string) {
  return EMAIL_PATTERN.test(value.trim());
}

function statusLabel(status: string) {
  switch (status.toLowerCase()) {
    case 'pending':
      return 'En cola…';
    case 'processing':
      return 'Procesando vídeo e informe…';
    case 'ready':
      return 'Informe listo';
    case 'failed':
      return 'El informe ha fallado';
    default:
      return status;
  }
}

export default function EnvioScreen() {
  const insets = useSafeAreaInsets();
  const { plateUri, damageVideoUri, tirePhotos, vehicle, reset } = useInforme();
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportStatus, setReportStatus] = useState<InspectionReport | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const tireCount = TIRES.filter((tire) => Boolean(tirePhotos[tire.id])).length;
  const emailOk = isValidEmail(email);
  const showEmailError = touched && email.trim().length > 0 && !emailOk;
  const canSend = emailOk && Boolean(vehicle?.id) && Boolean(damageVideoUri);

  const finish = () => {
    reset();
    router.replace('/');
  };

  const sendInforme = async () => {
    setTouched(true);
    setError(null);
    if (!emailOk) {
      return;
    }
    if (!vehicle?.id) {
      setError('Falta registrar el vehículo (paso matrícula).');
      return;
    }
    if (!damageVideoUri) {
      setError('Falta el vídeo 360 del paso de daños.');
      return;
    }

    const recipient = email.trim();
    setSending(true);
    setReportStatus(null);
    try {
      const result = await getInspectionServices().submitWalkaroundReport.execute(
        {
          vehicleId: vehicle.id,
          emailTo: recipient,
          videoUri: damageVideoUri,
        },
        (status) => setReportStatus(status),
      );

      if (result.status.status.toLowerCase() === 'failed') {
        setError(result.status.error || 'El backend no ha podido generar el informe.');
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }

      setSentTo(result.status.emailTo || recipient);
      setReportStatus(result.status);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (cause) {
      const message =
        cause instanceof InspectionError
          ? cause.message
          : 'No se ha podido enviar el informe. Inténtalo de nuevo.';
      setError(message);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setSending(false);
    }
  };

  if (sentTo) {
    const findings = reportStatus?.findings?.length ?? 0;
    return (
      <View style={styles.screen}>
        <StepHeader stepIndex={3} title="Informe enviado" onBack={finish} />
        <View style={styles.content}>
          <Text style={styles.lead}>Listo</Text>
          <Text style={styles.body}>
            El informe se ha enviado a {sentTo}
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

  return (
    <View style={styles.screen}>
      <StepHeader stepIndex={3} title="Enviar informe" onBack={() => router.back()} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <View style={styles.content}>
          <Text style={styles.lead}>Email del cliente</Text>
          <Text style={styles.body}>
            El backend procesará el vídeo 360, generará el PDF con vehículo y flancos, y lo enviará
            por correo.
          </Text>

          {vehicle?.plate || vehicle?.brand ? (
            <Text style={styles.meta}>
              {[vehicle?.plate, vehicle?.brand, vehicle?.model].filter(Boolean).join(' · ')}
            </Text>
          ) : null}

          <View style={styles.field}>
            <Text style={styles.label}>Correo electrónico</Text>
            <TextInput
              accessibilityLabel="Email del cliente"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              keyboardType="email-address"
              onBlur={() => setTouched(true)}
              onChangeText={(value) => {
                setEmail(value);
                if (error) {
                  setError(null);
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

          <View style={styles.summary}>
            <Text style={styles.summaryTitle}>Se enviará</Text>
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
          {sending ? (
            <View style={styles.sending}>
              <ActivityIndicator color={colors.ink} />
              <Text style={styles.sendingLabel}>
                {reportStatus ? statusLabel(reportStatus.status) : 'Subiendo vídeo…'}
              </Text>
            </View>
          ) : (
            <PrimaryButton
              disabled={!canSend}
              label="Enviar informe"
              onPress={() => void sendInforme()}
            />
          )}
          <Pressable accessibilityRole="button" onPress={finish} style={styles.skip}>
            <Text style={styles.skipLabel}>Terminar sin enviar</Text>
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
    fontSize: 17,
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
