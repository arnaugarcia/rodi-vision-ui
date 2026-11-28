import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/BrandMark';
import { PrimaryButton } from '@/components/PrimaryButton';
import { getInspectionServices } from '@/inspection/composition/createInspectionServices';
import { colors, space } from '@/theme';
import {
  enrichWorkshopVehicle,
  mockWorkshopVehicles,
  WORKSHOP_STATUS_LABEL,
  WORKSHOP_STATUS_TONE,
  type WorkshopVehicle,
} from '@/workshop/mock';

export default function VehiculoDetalleScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const vehicleId = Array.isArray(id) ? id[0] : id;
  const [item, setItem] = useState<WorkshopVehicle | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!vehicleId) {
        setError('Vehículo no encontrado');
        setLoading(false);
        return;
      }
      try {
        if (vehicleId.startsWith('mock-')) {
          const mock = mockWorkshopVehicles().find((row) => row.id === vehicleId) ?? null;
          if (!cancelled) {
            setItem(mock);
          }
        } else {
          const dto = await getInspectionServices().gateway.getVehicle(vehicleId);
          if (!cancelled) {
            setItem(
              enrichWorkshopVehicle({
                ...dto,
                createdAt: new Date().toISOString(),
                hasReport: false,
                reportGenerated: false,
                reportCount: 0,
                latestReportStatus: null,
              }),
            );
          }
        }
      } catch {
        const mock = mockWorkshopVehicles().find((row) => row.id === vehicleId);
        if (!cancelled) {
          setItem(
            mock ??
              enrichWorkshopVehicle({
                id: vehicleId,
                plate: null,
                brand: null,
                model: null,
                vin: null,
                country: 'ES',
                tech: {},
                tires: [],
                createdAt: new Date().toISOString(),
                hasReport: false,
                reportGenerated: false,
                reportCount: 0,
                latestReportStatus: null,
              }),
          );
          setError('Detalle mockeado · no se pudo cargar de la API');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [vehicleId]);

  const tone = useMemo(
    () => (item ? WORKSHOP_STATUS_TONE[item.workshopStatus] : colors.muted),
    [item],
  );

  const remove = async () => {
    if (!item) {
      return;
    }
    setDeleting(true);
    try {
      if (!item.id.startsWith('mock-')) {
        await getInspectionServices().gateway.deleteVehicle(item.id);
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/vehiculos');
    } catch {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      router.replace('/vehiculos');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <BrandMark width={168} />
        <View style={styles.headerRow}>
          <Pressable accessibilityRole="button" hitSlop={12} onPress={() => router.back()}>
            <Text style={styles.back}>Atrás</Text>
          </Pressable>
          <Text style={styles.kicker}>Detalle</Text>
        </View>
        <Text style={styles.title}>{item?.plate ?? 'Vehículo'}</Text>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.ink} size="large" />
        </View>
      ) : !item ? (
        <View style={styles.centered}>
          <Text style={styles.empty}>No se encontró el vehículo.</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 24) }]}
        >
          <Image source={item.photo} style={styles.heroPhoto} contentFit="cover" />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={[styles.statusPill, { backgroundColor: `${tone}22` }]}>
            <View style={[styles.statusDot, { backgroundColor: tone }]} />
            <Text style={[styles.statusLabel, { color: tone }]}>
              {WORKSHOP_STATUS_LABEL[item.workshopStatus]}
            </Text>
          </View>
          <Text style={styles.subtitle}>
            {[item.brand, item.model].filter(Boolean).join(' ') || 'Sin marca / modelo'}
          </Text>

          <View style={styles.grid}>
            <Info label="Box" value={item.bay} />
            <Info label="Entrada" value={item.arrivedAt} />
            <Info label="Estimado" value={item.estimatedReady} />
            <Info label="VIN" value={item.vin ?? '—'} />
            <Info label="Informes" value={String(item.reportCount)} />
            <Info
              label="PDF"
              value={item.reportGenerated ? 'Generado' : item.hasReport ? 'En curso' : 'No'}
            />
          </View>

          <View style={styles.notes}>
            <Text style={styles.notesTitle}>Notas de taller</Text>
            <Text style={styles.notesBody}>{item.notes}</Text>
          </View>

          <PrimaryButton
            label={deleting ? 'Eliminando…' : 'Quitar de recepción'}
            disabled={deleting}
            onPress={() => {
              void remove();
            }}
          />
        </ScrollView>
      )}
    </View>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.info}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.canvas,
    flex: 1,
  },
  header: {
    backgroundColor: colors.white,
    borderBottomColor: colors.line,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
    paddingBottom: 16,
    paddingHorizontal: space.screen,
  },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  back: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: '600',
  },
  kicker: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  title: {
    color: colors.ink,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  centered: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  empty: {
    color: colors.muted,
    fontSize: 16,
  },
  content: {
    gap: 14,
    paddingHorizontal: space.screen,
    paddingTop: 16,
  },
  heroPhoto: {
    backgroundColor: colors.line,
    borderCurve: 'continuous',
    borderRadius: 22,
    height: 200,
    width: '100%',
  },
  error: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '600',
  },
  statusPill: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderCurve: 'continuous',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  statusDot: {
    borderRadius: 5,
    height: 10,
    width: 10,
  },
  statusLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.ink,
    fontSize: 22,
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  info: {
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderCurve: 'continuous',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 2,
    minWidth: '47%',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  infoLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  infoValue: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '600',
  },
  notes: {
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderCurve: 'continuous',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 6,
    padding: 16,
  },
  notesTitle: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  notesBody: {
    color: colors.muted,
    fontSize: 16,
    lineHeight: 22,
  },
});
