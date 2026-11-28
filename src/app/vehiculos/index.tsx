import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/BrandMark';
import { SwipeToDeleteRow } from '@/components/SwipeToDeleteRow';
import { getInspectionServices } from '@/inspection/composition/createInspectionServices';
import { InspectionError } from '@/inspection/domain/model/InspectionError';
import { colors, space } from '@/theme';
import {
  enrichWorkshopVehicle,
  mockWorkshopVehicles,
  WORKSHOP_STATUS_LABEL,
  WORKSHOP_STATUS_TONE,
  type WorkshopVehicle,
} from '@/workshop/mock';

function vehicleTitle(item: WorkshopVehicle) {
  return item.plate?.trim() || 'Sin matrícula';
}

function vehicleSubtitle(item: WorkshopVehicle) {
  const parts = [item.brand, item.model].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : 'Marca / modelo no disponibles';
}

export default function VehiculosScreen() {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<WorkshopVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [usingMock, setUsingMock] = useState(false);

  const load = useCallback(async (mode: 'initial' | 'refresh' = 'initial') => {
    if (mode === 'refresh') {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const list = await getInspectionServices().gateway.listVehicles();
      if (list.length === 0) {
        setItems(mockWorkshopVehicles());
        setUsingMock(true);
      } else {
        setItems(list.map(enrichWorkshopVehicle));
        setUsingMock(false);
      }
    } catch (cause) {
      setItems(mockWorkshopVehicles());
      setUsingMock(true);
      const message =
        cause instanceof InspectionError
          ? `${cause.message} · mostrando datos de demo`
          : 'Sin conexión a la API · mostrando datos de demo';
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load('initial');
    }, [load]),
  );

  const deleteVehicle = async (item: WorkshopVehicle) => {
    setDeletingId(item.id);
    setError(null);
    try {
      if (!item.id.startsWith('mock-')) {
        await getInspectionServices().gateway.deleteVehicle(item.id);
      }
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (cause) {
      // Si falla la API, quítalo igual de la UI local.
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      const message =
        cause instanceof InspectionError
          ? `${cause.message} · quitado de la lista local`
          : 'Quitado de la lista local';
      setError(message);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } finally {
      setDeletingId(null);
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
          <Text style={styles.kicker}>Recepción</Text>
        </View>
        <Text style={styles.title}>Vehículos recepcionados</Text>
        <Text style={styles.lead}>
          Estado en taller. Desliza a la derecha para eliminar; toca para ver el detalle.
        </Text>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.ink} size="large" />
        </View>
      ) : (
        <FlatList
          contentContainerStyle={[
            styles.list,
            { paddingBottom: Math.max(insets.bottom, 24) },
            items.length === 0 ? styles.listEmpty : null,
          ]}
          data={items}
          keyExtractor={(item) => item.id}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                void load('refresh');
              }}
              tintColor={colors.ink}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No hay vehículos</Text>
              <Text style={styles.emptyLead}>
                Cuando registres una matrícula en un informe, aparecerá aquí.
              </Text>
            </View>
          }
          ListHeaderComponent={
            error || usingMock ? (
              <View style={styles.banner}>
                <Text style={styles.bannerText}>
                  {error ?? 'Lista de demo con estados aleatorios de taller'}
                </Text>
              </View>
            ) : undefined
          }
          renderItem={({ item }) => {
            const busy = deletingId === item.id;
            const tone = WORKSHOP_STATUS_TONE[item.workshopStatus];
            return (
              <SwipeToDeleteRow
                disabled={busy || deletingId != null}
                onDelete={() => {
                  void deleteVehicle(item);
                }}
              >
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push(`/vehiculos/${item.id}`)}
                  style={({ pressed }) => [styles.card, pressed ? styles.cardPressed : null]}
                >
                  <Image
                    source={item.photo}
                    style={styles.photo}
                    contentFit="cover"
                    transition={200}
                  />
                  <View style={styles.cardCopy}>
                    <Text style={styles.plate}>{vehicleTitle(item)}</Text>
                    <Text style={styles.meta}>{vehicleSubtitle(item)}</Text>
                    <View style={styles.statusRow}>
                      <View style={[styles.badge, { backgroundColor: `${tone}22` }]}>
                        <View style={[styles.badgeDot, { backgroundColor: tone }]} />
                        <Text style={[styles.badgeLabel, { color: tone }]}>
                          {WORKSHOP_STATUS_LABEL[item.workshopStatus]}
                        </Text>
                      </View>
                      <Text style={styles.bay}>{item.bay}</Text>
                    </View>
                  </View>
                </Pressable>
              </SwipeToDeleteRow>
            );
          }}
        />
      )}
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
  lead: {
    color: colors.muted,
    fontSize: 16,
  },
  centered: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  list: {
    paddingHorizontal: space.screen,
    paddingTop: 16,
  },
  separator: {
    height: 12,
  },
  listEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: '700',
  },
  emptyLead: {
    color: colors.muted,
    fontSize: 16,
    textAlign: 'center',
  },
  banner: {
    backgroundColor: '#FFF6CC',
    borderCurve: 'continuous',
    borderRadius: 14,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  bannerText: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  card: {
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderCurve: 'continuous',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 12,
    overflow: 'hidden',
    padding: 10,
  },
  cardPressed: {
    backgroundColor: colors.yellowHover,
  },
  photo: {
    backgroundColor: colors.line,
    borderCurve: 'continuous',
    borderRadius: 12,
    height: 84,
    width: 96,
  },
  cardCopy: {
    flex: 1,
    gap: 4,
    justifyContent: 'center',
    paddingRight: 4,
  },
  plate: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  meta: {
    color: colors.muted,
    fontSize: 15,
  },
  statusRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  badge: {
    alignItems: 'center',
    borderCurve: 'continuous',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeDot: {
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  badgeLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  bay: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
});
