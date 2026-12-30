import { Platform, Text } from 'react-native';
import { colors } from '../../theme/tokens';

export type IconName =
  | 'bell'
  | 'search'
  | 'close'
  | 'shuffle'
  | 'star'
  | 'starOutline'
  | 'checkCircle'
  | 'attemptCircle'
  | 'emptyCircle'
  | 'dashboard'
  | 'code'
  | 'trophy'
  | 'compass'
  | 'school'
  | 'swords'
  | 'clipboard'
  | 'video'
  | 'graduation'
  | 'user'
  | 'globe'
  | 'chevronLeft'
  | 'chevronRight'
  | 'info'
  | 'bolt'
  | 'shield'
  | 'award'
  | 'flame'
  | 'target'
  | 'arrowRight'
  | 'panelLeft'
  | 'mail'
  | 'lock'
  | 'eye'
  | 'eyeOff'
  | 'play';

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
}

const NATIVE_FALLBACKS: Record<IconName, string> = {
  bell: '•',
  search: '⌕',
  close: '×',
  shuffle: '⇄',
  star: '★',
  starOutline: '☆',
  checkCircle: '✓',
  attemptCircle: '◐',
  emptyCircle: '—',
  dashboard: '◫',
  code: '</>',
  trophy: '△',
  compass: '◎',
  school: '▤',
  swords: '⚔',
  clipboard: '☐',
  video: '▶',
  graduation: '◈',
  user: '○',
  globe: '⊕',
  chevronLeft: '‹',
  chevronRight: '›',
  info: 'ⓘ',
  bolt: '⚡',
  shield: '⛨',
  award: '★',
  flame: '▲',
  target: '◎',
  arrowRight: '→',
  panelLeft: '◧',
  mail: '@',
  lock: '•',
  eye: '◉',
  eyeOff: '◌',
  play: '▶',
};

export function Icon({ name, size = 16, color = colors.text }: IconProps) {
  if (Platform.OS !== 'web') {
    return <Text style={{ color, fontSize: size, fontWeight: '600' }}>{NATIVE_FALLBACKS[name]}</Text>;
  }

  const commonProps = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 1.85,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    style: { display: 'block', flexShrink: 0 },
  };

  switch (name) {
    case 'bell':
      return (
        <svg {...commonProps}>
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
      );
    case 'search':
      return (
        <svg {...commonProps}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      );
    case 'close':
      return (
        <svg {...commonProps}>
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      );
    case 'shuffle':
      return (
        <svg {...commonProps}>
          <path d="m16 3 4 4-4 4" />
          <path d="M4 7h16" />
          <path d="m8 21-4-4 4-4" />
          <path d="M20 17H4" />
        </svg>
      );
    case 'star':
      return (
        <svg {...commonProps} fill={color}>
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      );
    case 'starOutline':
      return (
        <svg {...commonProps}>
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      );
    case 'checkCircle':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="9" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case 'attemptCircle':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case 'emptyCircle':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="8" strokeDasharray="3 3" />
        </svg>
      );
    case 'dashboard':
      return (
        <svg {...commonProps}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case 'code':
      return (
        <svg {...commonProps}>
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </svg>
      );
    case 'trophy':
      return (
        <svg {...commonProps}>
          <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
          <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
          <path d="M4 22h16" />
          <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
          <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
          <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
        </svg>
      );
    case 'compass':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="9" />
          <polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5" />
        </svg>
      );
    case 'school':
      return (
        <svg {...commonProps}>
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
        </svg>
      );
    case 'swords':
      return (
        <svg {...commonProps}>
          <path d="m14.5 17.5-9-9V4h4.5l9 9" />
          <path d="m13 19 6-6" />
          <path d="m16 16 4 4" />
          <path d="m9.5 17.5-5 5" />
        </svg>
      );
    case 'clipboard':
      return (
        <svg {...commonProps}>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M9 9h6" />
          <path d="M9 13h6" />
          <path d="M9 17h4" />
        </svg>
      );
    case 'video':
      return (
        <svg {...commonProps}>
          <rect x="2" y="6" width="14" height="12" rx="2" />
          <path d="m22 8-6 4 6 4V8Z" />
        </svg>
      );
    case 'graduation':
      return (
        <svg {...commonProps}>
          <path d="m22 10-10-5-10 5 10 5 10-5Z" />
          <path d="M6 12v5c3 3 9 3 12 0v-5" />
        </svg>
      );
    case 'user':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c1.5-4 14.5-4 16 0" />
        </svg>
      );
    case 'globe':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3.6 9h16.8" />
          <path d="M3.6 15h16.8" />
          <path d="M12 3a13 13 0 0 0 0 18" />
          <path d="M12 3a13 13 0 0 1 0 18" />
        </svg>
      );
    case 'chevronLeft':
      return (
        <svg {...commonProps}>
          <path d="m15 18-6-6 6-6" />
        </svg>
      );
    case 'chevronRight':
      return (
        <svg {...commonProps}>
          <path d="m9 18 6-6-6-6" />
        </svg>
      );
    case 'info':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 16v-4" />
          <path d="M12 8h.01" />
        </svg>
      );
    case 'bolt':
      return (
        <svg {...commonProps}>
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...commonProps}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
        </svg>
      );
    case 'award':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="8" r="6" />
          <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
        </svg>
      );
    case 'flame':
      return (
        <svg {...commonProps}>
          <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5Z" />
        </svg>
      );
    case 'target':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" />
          <circle cx="12" cy="12" r="1.5" fill={color} />
        </svg>
      );
    case 'arrowRight':
      return (
        <svg {...commonProps}>
          <path d="M5 12h14" />
          <path d="m12 5 7 7-7 7" />
        </svg>
      );
    case 'panelLeft':
      return (
        <svg {...commonProps}>
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M9 3v18" />
        </svg>
      );
    case 'mail':
      return (
        <svg {...commonProps}>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </svg>
      );
    case 'lock':
      return (
        <svg {...commonProps}>
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      );
    case 'eye':
      return (
        <svg {...commonProps}>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
    case 'eyeOff':
      return (
        <svg {...commonProps}>
          <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
          <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
          <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
          <line x1="2" y1="2" x2="22" y2="22" />
        </svg>
      );
    case 'play':
      return (
        <svg {...commonProps} fill={color}>
          <polygon points="6 4 20 12 6 20 6 4" />
        </svg>
      );
  }
}
