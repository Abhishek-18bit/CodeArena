import { useId } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/tokens';

interface SectorNodeMarkProps {
  size?: number;
}

/** Faceted silver-and-white Sector Node C monogram (CodeArena official mark). */
export function SectorNodeMark({ size = 32 }: SectorNodeMarkProps) {
  const rawId = useId();
  const uid = `sn${rawId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

  if (Platform.OS !== 'web') {
    return (
      <View
        style={[
          styles.nativeRing,
          { width: size, height: size, borderRadius: size / 2 },
        ]}
      >
        <Text style={[styles.nativeLetter, { fontSize: Math.round(size * 0.48) }]}>C</Text>
      </View>
    );
  }

  const gradId = `${uid}-grad`;
  const maskId = `${uid}-cut`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#D4DCE5" />
          <stop offset="100%" stopColor="#A1ABB8" />
        </linearGradient>
        <mask id={maskId}>
          <rect width="512" height="512" fill="white" />
          <path
            d="M 341.74 228.37 L 331.17 247.06 A 10.16 10.16 0 0 1 331.17 264.94 L 341.74 283.63"
            fill="none"
            stroke="black"
            strokeWidth="3.2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <circle cx="326.30" cy="256.00" r="6" fill="black" />
        </mask>
      </defs>
      <g stroke="rgba(255,255,255,0.22)" strokeWidth="1.2">
        <path
          d="M 477.66 378.11 A 244.22 244.22 0 1 1 477.66 133.89 L 411.85 171.89 A 168.23 168.23 0 1 0 411.85 340.11 Z"
          fill={`url(#${gradId})`}
        />
        <path
          d="M 400.24 333.41 A 154.82 154.82 0 1 1 400.24 178.59 L 362.58 200.33 A 111.34 111.34 0 1 0 362.58 311.67 Z"
          fill="#D4D4D8"
        />
        <path
          d="M 349.75 306.23 A 97.52 97.52 0 1 1 349.75 205.77 L 316.66 225.65 A 58.92 58.92 0 1 0 316.66 286.35 Z"
          fill="#E4E4E7"
        />
      </g>
      <g mask={`url(#${maskId})`}>
        <path
          d="M 289.73 256.00 L 350.19 206.50 A 97.52 97.52 0 0 1 350.19 305.50 Z"
          fill="#F4F4F6"
        />
        <line
          x1="327.11"
          y1="219.38"
          x2="397.12"
          y2="177.31"
          stroke="#E4E4E7"
          strokeWidth="5.5"
        />
        <line
          x1="327.11"
          y1="292.62"
          x2="397.12"
          y2="334.69"
          stroke="#D4D4D8"
          strokeWidth="5.5"
        />
      </g>
    </svg>
  );
}

const styles = StyleSheet.create({
  nativeRing: {
    borderWidth: 2,
    borderColor: '#D4D4D8',
    backgroundColor: '#18181D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nativeLetter: {
    color: colors.text,
    fontWeight: '800',
  },
});
