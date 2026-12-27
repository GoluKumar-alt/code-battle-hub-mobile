export interface ColorPalette {
  mode: 'light' | 'dark';
  background: string;
  surface: string;
  surfaceElevated: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  border: string;
  borderStrong: string;
  primary: string;
  primaryMuted: string;
  primaryText: string;
  success: string;
  successMuted: string;
  warning: string;
  warningMuted: string;
  danger: string;
  dangerMuted: string;
  accentPurple: string;
  accentIndigo: string;
  accentTeal: string;
  tabBarBackground: string;
  tabBarBorder: string;
  statusBarStyle: 'light' | 'dark';
}

export const lightPalette: ColorPalette = {
  mode: 'light',
  background: '#F5F7FB',
  surface: '#FFFFFF',
  surfaceElevated: '#EEF2F7',
  text: '#0F172A',
  textMuted: '#475569',
  textSubtle: '#64748B',
  border: '#CBD5E1',
  borderStrong: '#64748B',
  primary: '#0284C7',
  primaryMuted: '#E0F2FE',
  primaryText: '#FFFFFF',
  success: '#059669',
  successMuted: '#D1FAE5',
  warning: '#B45309',
  warningMuted: '#FEF3C7',
  danger: '#DC2626',
  dangerMuted: '#FEE2E2',
  accentPurple: '#7C3AED',
  accentIndigo: '#4F46E5',
  accentTeal: '#0D9488',
  tabBarBackground: '#FFFFFF',
  tabBarBorder: '#CBD5E1',
  statusBarStyle: 'dark',
};

export const darkPalette: ColorPalette = {
  mode: 'dark',
  background: '#0B1120',
  surface: '#111A2E',
  surfaceElevated: '#17233B',
  text: '#F1F5F9',
  textMuted: '#94A3B8',
  textSubtle: '#64748B',
  border: '#2B3A55',
  borderStrong: '#475569',
  primary: '#38BDF8',
  primaryMuted: '#0C2A42',
  primaryText: '#0B1120',
  success: '#34D399',
  successMuted: '#0A2E25',
  warning: '#FBBF24',
  warningMuted: '#33240B',
  danger: '#F87171',
  dangerMuted: '#3B1519',
  accentPurple: '#A78BFA',
  accentIndigo: '#818CF8',
  accentTeal: '#2DD4BF',
  tabBarBackground: '#0E1628',
  tabBarBorder: '#23314A',
  statusBarStyle: 'light',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const typography = {
  display: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700' as const,
    letterSpacing: -0.5,
  },
  title: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700' as const,
    letterSpacing: -0.25,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400' as const,
  },
  bodyStrong: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600' as const,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400' as const,
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600' as const,
    letterSpacing: 0.4,
  },
} as const;
