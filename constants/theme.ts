export const colors = {
  forest: '#1F4D2B',
  forestDark: '#143620',
  leaf: '#3A7D44',
  leafSoft: '#E3EFDF',
  cream: '#FBF6EC',
  sand: '#F1E8D6',
  card: '#FFFFFF',
  terracotta: '#C8694A',
  terracottaSoft: '#F7E3DA',
  amber: '#D98E2B',
  amberSoft: '#FBEBD2',
  danger: '#B23A2E',
  dangerSoft: '#F6DEDB',
  text: '#1E2A20',
  muted: '#5E6B5F',
  border: '#E4DCCB',
  white: '#FFFFFF',
} as const;

export const fonts = {
  light: 'HindSiliguri_300Light',
  regular: 'HindSiliguri_400Regular',
  medium: 'HindSiliguri_500Medium',
  semibold: 'HindSiliguri_600SemiBold',
  bold: 'HindSiliguri_700Bold',
} as const;

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const shadow = {
  shadowColor: '#143620',
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
} as const;
