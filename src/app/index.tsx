import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCapture } from '@/capture/composition/CaptureProvider';
import { BrandMark } from '@/components/BrandMark';
import { PrimaryButton } from '@/components/PrimaryButton';
import { RaybanStatusFlag } from '@/components/RaybanStatusFlag';
import { STEPS } from '@/steps';
import { useInforme } from '@/state/informe';
import { colors, space } from '@/theme';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { reset } = useInforme();
  const { connected } = useCapture();

  const startInforme = () => {
    reset();
    router.push('/informe/matricula');
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 20 }]}
        contentInsetAdjustmentBehavior="never"
      >
        <View style={styles.hero}>
          <BrandMark variant="yellow" width={300} />
          <RaybanStatusFlag />
          <Text style={styles.eyebrow}>Asistente de taller</Text>
          <Text style={styles.title}>Informe de vehículo</Text>
          <Text style={styles.lead}>
            {connected
              ? 'Cuatro pasos: matrícula, vídeo 360 de daños, flancos y envío por email. Las capturas se harán con las Ray-Ban Meta.'
              : 'Cuatro pasos: matrícula, vídeo 360 de daños, flancos de los 4 neumáticos y envío por email al cliente. Esta versión usa la cámara del teléfono.'}
          </Text>
        </View>
        <View style={styles.timeline}>
          {STEPS.map((step, index) => (
            <View key={step.id} style={styles.step}>
              <View style={styles.rail}>
                <View style={[styles.dot, index === 0 ? styles.dotOn : null]} />
                {index < STEPS.length - 1 ? <View style={styles.line} /> : null}
              </View>
              <View style={styles.stepCopy}>
                <Text style={[styles.stepLabel, index === 0 ? styles.stepLabelOn : null]}>
                  {step.label}
                </Text>
                <Text style={styles.stepHint}>{step.hint}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <PrimaryButton label="Iniciar informe" onPress={startInforme} />
        <Text style={styles.footerNote}>Paso 1 · matrícula</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.canvas,
    flex: 1,
  },
  content: {
    paddingBottom: 24,
    paddingHorizontal: space.screen,
  },
  hero: {
    backgroundColor: colors.yellow,
    borderCurve: 'continuous',
    borderRadius: 28,
    gap: 10,
    marginBottom: 28,
    paddingBottom: 28,
    paddingHorizontal: 20,
    paddingTop: 22,
  },
  eyebrow: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginTop: 18,
    textTransform: 'uppercase',
  },
  title: {
    color: colors.ink,
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  lead: {
    color: colors.ink,
    fontSize: 17,
  },
  timeline: {
    gap: 0,
    paddingLeft: 4,
  },
  step: {
    flexDirection: 'row',
    gap: 14,
  },
  rail: {
    alignItems: 'center',
    width: 16,
  },
  dot: {
    backgroundColor: colors.line,
    borderRadius: 6,
    height: 12,
    marginTop: 4,
    width: 12,
  },
  dotOn: {
    backgroundColor: colors.yellow,
    boxShadow: '0 0 0 4px rgba(246, 208, 0, 0.35)',
  },
  line: {
    backgroundColor: colors.line,
    flex: 1,
    marginTop: 6,
    width: 2,
  },
  stepCopy: {
    flex: 1,
    gap: 2,
    paddingBottom: 22,
  },
  stepLabel: {
    color: colors.muted,
    fontSize: 17,
    fontWeight: '700',
  },
  stepLabelOn: {
    color: colors.ink,
  },
  stepHint: {
    color: colors.muted,
    fontSize: 17,
  },
  footer: {
    gap: 10,
    paddingHorizontal: space.screen,
    paddingTop: 8,
  },
  footerNote: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
});
