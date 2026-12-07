export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  input: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textFaint: string;
  accent: string;
  accentMuted: string;
  onAccent: string;
  success: string;
  successMuted: string;
  successText: string;
  warning: string;
  warningMuted: string;
  warningText: string;
  danger: string;
  dangerMuted: string;
  dangerText: string;
  info: string;
  infoMuted: string;
  infoText: string;
  overlay: string;
}

export const darkColors: ThemeColors = {
  background: '#0B0B0C',
  surface: '#1C1C1E',
  surfaceElevated: '#26262A',
  input: '#121214',
  border: '#2C2C30',
  borderStrong: '#3A3A40',
  text: '#EDEDEF',
  textMuted: '#9A9AA2',
  textFaint: '#66666E',
  accent: '#7CC59A',
  accentMuted: '#1F3A2B',
  onAccent: '#0B0B0C',
  success: '#5DBF8E',
  successMuted: '#1D3A2C',
  successText: '#5DBF8E',
  warning: '#F0A63A',
  warningMuted: '#3A3020',
  warningText: '#F0A63A',
  danger: '#E2605F',
  dangerMuted: '#3A1F1D',
  dangerText: '#E2605F',
  info: '#8FB3E8',
  infoMuted: '#1F2A3A',
  infoText: '#8FB3E8',
  overlay: 'rgba(0,0,0,0.6)',
};

export const lightColors: ThemeColors = {
  background: '#F2F2F5',
  surface: '#FFFFFF',
  surfaceElevated: '#E9E9EE',
  input: '#F7F7F9',
  border: '#DEDEE4',
  borderStrong: '#C6C6CE',
  text: '#17171A',
  textMuted: '#5B5B63',
  textFaint: '#6B6B74',
  accent: '#2B8556',
  accentMuted: '#E2F4EA',
  onAccent: '#FFFFFF',
  success: '#1E8C57',
  successMuted: '#E2F4EA',
  successText: '#16683F',
  warning: '#D9920F',
  warningMuted: '#FBF0DC',
  warningText: '#8A5A00',
  danger: '#C93B37',
  dangerMuted: '#FBE4E2',
  dangerText: '#A52B27',
  info: '#3B6FC4',
  infoMuted: '#E3ECFA',
  infoText: '#2D5BA8',
  overlay: 'rgba(0,0,0,0.35)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const font = {
  xs: 12,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 22,
  xxl: 28,
} as const;
