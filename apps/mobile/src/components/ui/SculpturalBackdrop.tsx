import { useId } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

interface SculpturalBackdropProps {
  intensity?: 'normal' | 'subtle';
}

export function SculpturalBackdrop({ intensity = 'normal' }: SculpturalBackdropProps) {
  const rawId = useId();
  const uid = `ca${rawId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

  if (Platform.OS !== 'web') {
    return <View pointerEvents="none" style={[styles.nativeBase, intensity === 'subtle' && { opacity: 0.5 }]} />;
  }

  const opacity = intensity === 'subtle' ? 0.48 : 1;

  const blurWideId = `${uid}-blur-wide`;
  const blurMidId = `${uid}-blur-mid`;
  const blurRimId = `${uid}-blur-rim`;
  const ribbonBody1Id = `${uid}-ribbon-body-1`;
  const ribbonSheen1Id = `${uid}-ribbon-sheen-1`;
  const specRim1Id = `${uid}-spec-rim-1`;
  const ribbonBody2Id = `${uid}-ribbon-body-2`;
  const ribbonSheen2Id = `${uid}-ribbon-sheen-2`;
  const specRim2Id = `${uid}-spec-rim-2`;
  const vignetteId = `${uid}-vignette`;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
        overflow: 'hidden',
        backgroundColor: '#060607',
        opacity,
      }}
    >
      {/* Subtle studio ambient keylight */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(ellipse 85% 60% at 52% -8%, rgba(255,255,255,0.065), transparent 62%), radial-gradient(ellipse 65% 50% at 88% 85%, rgba(212,212,216,0.045), transparent 60%)',
        }}
      />

      {/* Sculptural glossy obsidian 3D ribbons */}
      <svg
        viewBox="0 0 1600 1000"
        preserveAspectRatio="xMidYMid slice"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      >
        <defs>
          <filter id={blurWideId} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="28" />
          </filter>
          <filter id={blurMidId} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="12" />
          </filter>
          <filter id={blurRimId} x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="1.8" />
          </filter>

          <linearGradient id={ribbonBody1Id} x1="0%" y1="0%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#09090B" />
            <stop offset="32%" stopColor="#1B1B20" />
            <stop offset="65%" stopColor="#121216" />
            <stop offset="100%" stopColor="#08080A" />
          </linearGradient>

          <linearGradient id={ribbonSheen1Id} x1="5%" y1="0%" x2="95%" y2="75%">
            <stop offset="0%" stopColor="#18181B" stopOpacity="0" />
            <stop offset="28%" stopColor="#52525B" stopOpacity="0.65" />
            <stop offset="52%" stopColor="#A1A1AA" stopOpacity="0.45" />
            <stop offset="78%" stopColor="#27272A" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#09090B" stopOpacity="0" />
          </linearGradient>

          <linearGradient id={specRim1Id} x1="0%" y1="0%" x2="100%" y2="70%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="24%" stopColor="#E4E4E7" stopOpacity="0.55" />
            <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.72" />
            <stop offset="74%" stopColor="#A1A1AA" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          <linearGradient id={ribbonBody2Id} x1="0%" y1="100%" x2="100%" y2="15%">
            <stop offset="0%" stopColor="#08080A" />
            <stop offset="45%" stopColor="#19191E" />
            <stop offset="80%" stopColor="#101013" />
            <stop offset="100%" stopColor="#070709" />
          </linearGradient>

          <linearGradient id={ribbonSheen2Id} x1="0%" y1="90%" x2="100%" y2="15%">
            <stop offset="0%" stopColor="#27272A" stopOpacity="0" />
            <stop offset="38%" stopColor="#52525B" stopOpacity="0.52" />
            <stop offset="68%" stopColor="#D4D4D8" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#18181B" stopOpacity="0" />
          </linearGradient>

          <linearGradient id={specRim2Id} x1="0%" y1="90%" x2="100%" y2="20%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="35%" stopColor="#D4D4D8" stopOpacity="0.34" />
            <stop offset="66%" stopColor="#FFFFFF" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          <radialGradient id={vignetteId} cx="50%" cy="50%" r="72%">
            <stop offset="45%" stopColor="#050506" stopOpacity="0" />
            <stop offset="100%" stopColor="#040405" stopOpacity="0.72" />
          </radialGradient>
        </defs>

        {/* Secondary deep background sweep (bottom-left to upper-right) */}
        <path
          d="M -160 880 C 260 690, 740 940, 1660 390"
          fill="none"
          stroke="#020203"
          strokeWidth="290"
          filter={`url(#${blurWideId})`}
        />
        <path
          d="M -160 880 C 260 690, 740 940, 1660 390"
          fill="none"
          stroke={`url(#${ribbonBody2Id})`}
          strokeWidth="205"
          strokeLinecap="round"
        />
        <path
          d="M -150 850 C 270 660, 750 910, 1660 362"
          fill="none"
          stroke={`url(#${ribbonSheen2Id})`}
          strokeWidth="54"
          filter={`url(#${blurMidId})`}
        />
        <path
          d="M -140 806 C 280 618, 760 866, 1655 322"
          fill="none"
          stroke={`url(#${specRim2Id})`}
          strokeWidth="3.5"
          filter={`url(#${blurRimId})`}
        />

        {/* Interlocking sculptural fold at lower right */}
        <path
          d="M 520 1090 C 820 740, 1140 690, 1660 280"
          fill="none"
          stroke="#020203"
          strokeWidth="250"
          filter={`url(#${blurWideId})`}
        />
        <path
          d="M 520 1090 C 820 740, 1140 690, 1660 280"
          fill="none"
          stroke={`url(#${ribbonBody1Id})`}
          strokeWidth="170"
          strokeLinecap="round"
        />
        <path
          d="M 535 1062 C 835 715, 1152 664, 1660 256"
          fill="none"
          stroke={`url(#${ribbonSheen2Id})`}
          strokeWidth="42"
          filter={`url(#${blurMidId})`}
        />
        <path
          d="M 552 1020 C 852 674, 1168 625, 1658 218"
          fill="none"
          stroke={`url(#${specRim2Id})`}
          strokeWidth="3"
          filter={`url(#${blurRimId})`}
        />

        {/* Primary monumental sweeping metallic ribbon (upper-left to lower-right) */}
        <path
          d="M -140 130 C 310 -70, 960 110, 1680 820"
          fill="none"
          stroke="#010102"
          strokeWidth="320"
          filter={`url(#${blurWideId})`}
        />
        <path
          d="M -140 130 C 310 -70, 960 110, 1680 820"
          fill="none"
          stroke={`url(#${ribbonBody1Id})`}
          strokeWidth="230"
          strokeLinecap="round"
        />
        {/* Inner deep crease */}
        <path
          d="M -125 186 C 325 -14, 975 166, 1690 874"
          fill="none"
          stroke="#030304"
          strokeWidth="38"
          filter={`url(#${blurMidId})`}
        />
        {/* Satin curved volume highlight */}
        <path
          d="M -125 90 C 325 -108, 975 72, 1675 782"
          fill="none"
          stroke={`url(#${ribbonSheen1Id})`}
          strokeWidth="68"
          filter={`url(#${blurMidId})`}
        />
        {/* Crisp studio rim-light crest */}
        <path
          d="M -110 38 C 340 -158, 995 22, 1670 732"
          fill="none"
          stroke={`url(#${specRim1Id})`}
          strokeWidth="5"
          filter={`url(#${blurRimId})`}
        />
        <path
          d="M -110 37 C 340 -159, 995 21, 1670 731"
          fill="none"
          stroke={`url(#${specRim1Id})`}
          strokeWidth="1.6"
        />

        {/* Framing atmospheric vignette */}
        <rect width="1600" height="1000" fill={`url(#${vignetteId})`} />
      </svg>
    </div>
  );
}

const styles = StyleSheet.create({
  nativeBase: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#08080A',
  },
});
