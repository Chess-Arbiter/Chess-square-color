import { Platform } from 'react-native';

// Same palette as the web app (web/src/theme.css), which follows Chess-clock.
export const colors = {
  primary: '#1a1146',
  primarySoft: '#ebe8f7',
  light: '#f0f3fb',
  surface: '#f1f3fa',
  card: '#fff',
  text: '#1c1b29',
  muted: '#6b6a80',
  line: '#e2e1ec',
  // Classic lichess board squares.
  lightSquare: '#f0d9b5',
  darkSquare: '#b58863',
  correct: '#2e9e5b',
  wrong: '#d1453b',
};

export const radius = 16;

export const shadow = '0 1px 2px rgba(26, 17, 70, 0.06), 0 4px 16px rgba(26, 17, 70, 0.06)';

export const monospace = Platform.select({ ios: 'Menlo', default: 'monospace' });
