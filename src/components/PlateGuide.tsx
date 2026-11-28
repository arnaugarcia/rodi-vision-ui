import { StyleSheet, Text, View } from 'react-native';

import { PLATE_ASPECT, colors } from '@/theme';

type Props = {
  width: number;
};

function Corner({ position }: { position: 'tl' | 'tr' | 'bl' | 'br' }) {
  return <View style={[styles.corner, styles[position]]} />;
}

export function PlateGuide({ width }: Props) {
  const height = Math.round(width / PLATE_ASPECT);
  const stripWidth = Math.round(width * 0.12);

  return (
    <View style={[styles.frame, { width, height }]}>
      <View style={[styles.euStrip, { width: stripWidth }]}>
        <Text style={styles.euStars}>★★★</Text>
        <Text style={styles.euCode}>E</Text>
      </View>

      <View style={styles.plateBody}>
        <Text style={styles.ghostPlate}>0000 XXX</Text>
      </View>

      <Corner position="tl" />
      <Corner position="tr" />
      <Corner position="bl" />
      <Corner position="br" />
    </View>
  );
}

const CORNER = 28;
const THICK = 4;

const styles = StyleSheet.create({
  frame: {
    borderCurve: 'continuous',
    borderRadius: 6,
    overflow: 'visible',
  },
  euStrip: {
    alignItems: 'center',
    backgroundColor: colors.euBlue,
    borderBottomLeftRadius: 6,
    borderTopLeftRadius: 6,
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    paddingVertical: 6,
    position: 'absolute',
    top: 0,
  },
  euStars: {
    color: colors.yellow,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: -1,
  },
  euCode: {
    color: colors.white,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 2,
  },
  plateBody: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderColor: 'rgba(0, 212, 255, 0.35)',
    borderCurve: 'continuous',
    borderRadius: 6,
    borderWidth: 1,
    justifyContent: 'center',
  },
  ghostPlate: {
    color: 'rgba(255,255,255,0.28)',
    fontSize: 26,
    fontVariant: ['tabular-nums'],
    fontWeight: '800',
    letterSpacing: 3,
    marginLeft: 18,
  },
  corner: {
    borderColor: colors.scan,
    height: CORNER,
    position: 'absolute',
    width: CORNER,
  },
  tl: {
    borderLeftWidth: THICK,
    borderTopWidth: THICK,
    left: -2,
    top: -2,
  },
  tr: {
    borderRightWidth: THICK,
    borderTopWidth: THICK,
    right: -2,
    top: -2,
  },
  bl: {
    borderBottomWidth: THICK,
    borderLeftWidth: THICK,
    bottom: -2,
    left: -2,
  },
  br: {
    borderBottomWidth: THICK,
    borderRightWidth: THICK,
    bottom: -2,
    right: -2,
  },
});
