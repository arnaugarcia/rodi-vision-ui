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

import { submitInforme } from '@/api/informe';
import { PrimaryButton } from '@/components/PrimaryButton';
import { StepHeader } from '@/components/StepHeader';
import { useInforme } from '@/state/informe';
import { TIRES } from '@/tires';
import { colors, space } from '@/theme';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEmail(value: string) {
  return EMAIL_PATTERN.test(value.trim());
}

export default function EnvioScreen() {
  const insets = useSafeAreaInsets();
  const { plateUri, damageVideoUri, tirePhotos, reset } = useInforme();
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const tireCount = TIRES.filter((tire) => Boolean(tirePhotos[tire.id])).length;
  const emailOk = isValidEmail(email);
  const showEmailError = touched && email.trim().length > 0 && !emailOk;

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

    const recipient = email.trim();
    setSending(true);
    try {
      await submitInforme({
        email: recipient,
        plateUri,
        damageVideoUri,
        tirePhotos,
      });
      setSentTo(recipient);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : '';
      if (code === 'API_URL_MISSING') {
        setError('Falta configurar EXPO_PUBLIC_API_URL para el backend.');
      } else {
        setError('No se ha podido enviar el informe. Inténtalo de nuevo.');
      }
    } finally {
      setSending(false);
    }
  };

  if (sentTo) {
    return (
      <View style={styles.screen}>
        <StepHeader stepIndex={3} title="Informe enviado" onBack={finish} />
        <View style={styles.content}>
          <Text style={styles.lead}>Listo</Text>
          <Text style={styles.body}>
            El informe se ha enviado a {sentTo}. El cliente recibirá el correo con las capturas.
          </Text>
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
            Introduce el correo al que el backend enviará el informe con matrícula, vídeo 360 y
            flancos.
          </Text>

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
        </View>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          {sending ? (
            <View style={styles.sending}>
              <ActivityIndicator color={colors.ink} />
              <Text style={styles.sendingLabel}>Enviando al servidor…</Text>
            </View>
          ) : (
            <PrimaryButton
              disabled={!emailOk}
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
