import { Platform } from 'react-native';

const SCROLLBAR_STYLE_ID = 'codearena-scrollbar-style';

export const HAIRLINE_GRAPHITE_SCROLLBAR_CSS = `
:root,
html {
  color-scheme: dark;
}

* {
  scrollbar-width: thin;
  scrollbar-color: #3f3f46 #0a0a0c;
}

::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

::-webkit-scrollbar-button {
  display: none;
  width: 0;
  height: 0;
}

::-webkit-scrollbar-track {
  background: #0a0a0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 999px;
}

::-webkit-scrollbar-thumb {
  background-color: #3f3f46;
  background-clip: padding-box;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 999px;
}

::-webkit-scrollbar-thumb:hover {
  background-color: #52525b;
  border-color: rgba(255, 255, 255, 0.24);
}

::-webkit-scrollbar-thumb:active {
  background-color: #71717a;
  border-color: rgba(255, 255, 255, 0.32);
}

::-webkit-scrollbar-corner {
  background: #060607;
}
`;

/**
 * Idempotently injects the Hairline Graphite Rail custom scrollbar stylesheet
 * into document.head on web. No-op on iOS/Android native builds.
 */
export function installWebScrollbarStyles(): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (document.getElementById(SCROLLBAR_STYLE_ID)) return;

  const styleEl = document.createElement('style');
  styleEl.id = SCROLLBAR_STYLE_ID;
  styleEl.textContent = HAIRLINE_GRAPHITE_SCROLLBAR_CSS;
  document.head.appendChild(styleEl);
}
