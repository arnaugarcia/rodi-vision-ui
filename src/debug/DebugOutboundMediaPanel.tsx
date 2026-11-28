import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  clearOutboundMedia,
  subscribeOutboundMedia,
  type OutboundMediaItem,
} from '@/debug/outboundMedia';
import { colors, space } from '@/theme';

function Preview({ item }: { item: OutboundMediaItem }) {
  if (item.kind === 'image') {
    return <Image contentFit="contain" source={{ uri: item.uri }} style={styles.previewMedia} />;
  }
  return <VideoPreview uri={item.uri} />;
}

function VideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
    instance.play();
  });
  return (
    <VideoView
      allowsPictureInPicture={false}
      contentFit="contain"
      nativeControls
      player={player}
      style={styles.previewMedia}
    />
  );
}

async function shareItem(item: OutboundMediaItem) {
  // Share nativo de RN: no requiere módulo nativo extra ni rebuild.
  await Share.share(
    Platform.OS === 'ios'
      ? { url: item.uri, title: item.label }
      : { message: item.uri, title: item.label, url: item.uri },
  );
}

/** Panel flotante __DEV__: previsualiza y exporta los medias que van a la API. */
export function DebugOutboundMediaPanel() {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<OutboundMediaItem[]>([]);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<OutboundMediaItem | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);

  useEffect(() => subscribeOutboundMedia(setItems), []);

  if (!__DEV__) {
    return null;
  }

  return (
    <>
      <Pressable
        accessibilityLabel="Abrir debug de medias API"
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={[styles.fab, { bottom: Math.max(insets.bottom, 12) + 72 }]}
      >
        <Text style={styles.fabLabel}>DBG {items.length}</Text>
      </Pressable>

      <Modal animationType="slide" onRequestClose={() => setOpen(false)} visible={open}>
        <View style={[styles.sheet, { paddingTop: insets.top + 12 }]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Medias → API</Text>
            <Pressable accessibilityRole="button" onPress={() => setOpen(false)}>
              <Text style={styles.link}>Cerrar</Text>
            </Pressable>
          </View>
          <Text style={styles.hint}>
            Ficheros listos para subir (tras comprimir). Comparte para guardarlos en Archivos /
            Fotos.
          </Text>
          <Text style={styles.hintMuted}>
            Ray-Ban 360: vídeo HEVC + audio PCM 16 kHz del mic de las gafas (stream DAT).
          </Text>

          <View style={styles.toolbar}>
            <Pressable accessibilityRole="button" onPress={() => clearOutboundMedia()}>
              <Text style={styles.link}>Vaciar</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.list}>
            {items.length === 0 ? (
              <Text style={styles.empty}>Aún no hay envíos en esta sesión.</Text>
            ) : (
              items.map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  onPress={() => {
                    setShareError(null);
                    setSelected(item);
                  }}
                  style={styles.row}
                >
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>{item.label}</Text>
                    <Text style={styles.rowMeta}>
                      {item.kind} · {item.mimeType}
                    </Text>
                    {item.note ? <Text style={styles.rowNote}>{item.note}</Text> : null}
                  </View>
                  <Text style={styles.chevron}>Ver</Text>
                </Pressable>
              ))
            )}
          </ScrollView>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => setSelected(null)}
        transparent
        visible={Boolean(selected)}
      >
        <View style={styles.previewBackdrop}>
          <View style={[styles.previewCard, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{selected?.label ?? 'Preview'}</Text>
              <Pressable accessibilityRole="button" onPress={() => setSelected(null)}>
                <Text style={styles.link}>Cerrar</Text>
              </Pressable>
            </View>
            {selected ? <Preview item={selected} /> : null}
            {selected?.note ? <Text style={styles.rowNote}>{selected.note}</Text> : null}
            {shareError ? <Text style={styles.error}>{shareError}</Text> : null}
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (!selected) {
                  return;
                }
                void shareItem(selected).catch((cause) => {
                  setShareError(
                    cause instanceof Error ? cause.message : 'No se pudo compartir el fichero.',
                  );
                });
              }}
              style={styles.shareButton}
            >
              <Text style={styles.shareLabel}>Descargar / compartir</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 16,
    zIndex: 50,
    backgroundColor: colors.ink,
    borderCurve: 'continuous',
    borderRadius: 18,
    minHeight: 36,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  fabLabel: {
    color: colors.yellow,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  sheet: {
    backgroundColor: colors.canvas,
    flex: 1,
    paddingHorizontal: space.screen,
  },
  sheetHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sheetTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: '800',
  },
  link: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '700',
  },
  hint: {
    color: colors.muted,
    fontSize: 14,
    marginBottom: 6,
  },
  hintMuted: {
    color: colors.disabledText,
    fontSize: 13,
    marginBottom: 12,
  },
  toolbar: {
    alignItems: 'flex-end',
    marginBottom: 8,
  },
  list: {
    gap: 8,
    paddingBottom: 40,
  },
  empty: {
    color: colors.muted,
    fontSize: 15,
  },
  row: {
    backgroundColor: colors.white,
    borderColor: colors.line,
    borderCurve: 'continuous',
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  rowMeta: {
    color: colors.muted,
    fontSize: 13,
  },
  rowNote: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  chevron: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  previewBackdrop: {
    backgroundColor: 'rgba(0,0,0,0.55)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  previewCard: {
    backgroundColor: colors.canvas,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    gap: 12,
    maxHeight: '88%',
    paddingHorizontal: space.screen,
    paddingTop: 16,
  },
  previewMedia: {
    backgroundColor: colors.ink,
    borderCurve: 'continuous',
    borderRadius: 12,
    height: 320,
    width: '100%',
  },
  shareButton: {
    alignItems: 'center',
    backgroundColor: colors.yellow,
    borderCurve: 'continuous',
    borderRadius: 14,
    minHeight: 52,
    justifyContent: 'center',
  },
  shareLabel: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: '800',
  },
  error: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '600',
  },
});
