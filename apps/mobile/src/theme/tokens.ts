export const colors = {
  bg: '#060607',
  surface: '#111114',
  surfaceElevated: '#232328',
  surfaceAlt: '#1B1B1F',
  surfaceMatte: 'rgba(16, 16, 19, 0.90)',
  bgCode: '#070708',
  border: 'rgba(255, 255, 255, 0.08)',
  borderBright: 'rgba(255, 255, 255, 0.14)',
  rimTop: 'rgba(255, 255, 255, 0.12)',
  borderFocus: '#3B82F6',
  primary: '#F4F4F6',
  primaryPressed: '#E4E4E7',
  primaryMuted: 'rgba(255, 255, 255, 0.08)',
  accent: '#3B82F6',
  success: '#22C55E',
  warning: '#F59E0B',
  danger: '#EF4444',
  info: '#38BDF8',
  text: '#F4F4F6',
  textSecondary: '#A1A1AA',
  textMuted: '#71717A',
} as const;

export const typography = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: '700' as const, letterSpacing: -0.5 },
  h1: { fontSize: 22, lineHeight: 28, fontWeight: '700' as const, letterSpacing: -0.3 },
  h2: { fontSize: 17, lineHeight: 24, fontWeight: '600' as const, letterSpacing: -0.2 },
  h3: { fontSize: 15, lineHeight: 20, fontWeight: '600' as const },
  body: { fontSize: 14, lineHeight: 21, fontWeight: '400' as const },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '600' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' as const },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: '700' as const, letterSpacing: 0.4 },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 8,
  lg: 10,
  full: 9999,
} as const;
