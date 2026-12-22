export const lightColors = {
  primary: '#526DE5',
  primaryPressed: '#4059C9',
  primaryHover: '#4059C9',
  primarySoft: '#E9EDFF',
  primaryVeryLight: '#E9EDFF',
  midnight: '#252B3A',
  background: '#F7F8FC',
  backgroundSecondary: '#F1F3F9',
  surface: '#FFFFFF',
  surfaceSecondary: '#FAFBFE',
  cardSecondary: '#FAFBFE',
  border: '#E8EBF2',
  borderStrong: '#DCE3FF',
  textPrimary: '#252B3A',
  textSecondary: '#737C90',
  textTertiary: '#A0A8B8',
  textDiscreet: '#A0A8B8',
  success: '#45BFA4',
  successSoft: '#E5F6F1',
  warning: '#F2B965',
  warningSoft: '#FFF4DF',
  error: '#E66A72',
  errorSoft: '#FCEAEC',
  accent: '#F2B965',
  accentSoft: '#FFF4DF',
  white: '#FFFFFF',
  overlay: 'rgba(37, 43, 58, 0.45)',
  separator: '#EEF0F5',
} as const;

export const darkColors = {
  primary: '#7188F5',
  primaryPressed: '#8799FA',
  primaryHover: '#8799FA',
  primarySoft: '#29365B',
  primaryVeryLight: '#29365B',
  midnight: '#F3F5FA',
  background: '#151A27',
  backgroundSecondary: '#1B2232',
  surface: '#202738',
  surfaceSecondary: '#252E40',
  cardSecondary: '#252E40',
  border: '#303A4D',
  borderStrong: '#3D4B68',
  textPrimary: '#F3F5FA',
  textSecondary: '#A6B0C2',
  textTertiary: '#778399',
  textDiscreet: '#778399',
  success: '#55C9AE',
  successSoft: '#203B39',
  warning: '#F2BE70',
  warningSoft: '#403421',
  error: '#ED7C84',
  errorSoft: '#422B35',
  accent: '#F2BE70',
  accentSoft: '#403421',
  white: '#FFFFFF',
  overlay: 'rgba(0, 0, 0, 0.6)',
  separator: '#293246',
} as const;

export const colors = lightColors;

export const typography = {
  fontFamily: 'Inter_400Regular',
  fontFamilyMedium: 'Inter_500Medium',
  fontFamilySemiBold: 'Inter_600SemiBold',
  fontFamilyBold: 'Inter_700Bold',
  display: { fontSize: 30, lineHeight: 38, fontWeight: '600' },
  h1: { fontSize: 26, lineHeight: 34, fontWeight: '600' },
  h2: { fontSize: 20, lineHeight: 28, fontWeight: '600' },
  h3: { fontSize: 16, lineHeight: 23, fontWeight: '500' },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' },
  bodyMedium: { fontSize: 15, lineHeight: 22, fontWeight: '500' },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  micro: { fontSize: 11, lineHeight: 15, fontWeight: '500' },
} as const;

export const spacing = (n: number) => n * 4;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  small: 10,
  sm: 10,
  md: 12,
  button: 14,
  lg: 16,
  card: 18,
  xl: 18,
  modal: 24,
  pill: 999,
} as const;

export const shadows = {
  card: {
    shadowColor: '#252B3A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  raised: {
    shadowColor: '#252B3A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
} as const;

export const hitSlop = { top: 12, bottom: 12, left: 12, right: 12 } as const;

export const subjectPalette = [
  '#526DE5', '#45BFA4', '#F2B965', '#E66A72', '#7188F5',
  '#55C9AE', '#F2BE70', '#ED7C84', '#8799FA', '#A0A8B8',
] as const;
