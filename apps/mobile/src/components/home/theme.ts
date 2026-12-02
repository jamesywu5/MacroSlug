import { useColorScheme } from '@/hooks/use-color-scheme'

// Design tokens pulled from the MacroSlug home mockup.
export const colors = {
  background: '#FFFFFF',
  text: '#111111',
  textMuted: '#6B6B6B',
  accent: '#F5C451', // yellow: progress bars, highlights
  accentStroke: '#EDB33B',
  heart: '#EF4B6C',
  iconInactive: '#B8B8B8',
  tile: '#FAFAFA',
  border: '#EFEFEF',
  track: '#ECECEC', // empty part of a progress bar
  over: '#E5484D', // over a goal
  button: '#000000', // "More" button
  buttonText: '#FFFFFF',
  black: '#000000',
  white: '#FFFFFF',
}

export type HomeColors = typeof colors

/** The same tokens for dark mode. */
export const darkColors: HomeColors = {
  ...colors,
  background: '#000000',
  text: '#F2F2F2',
  textMuted: '#A0A0A6',
  iconInactive: '#5C5C62',
  tile: '#1C1C1E',
  border: '#2C2C2E',
  track: '#2E2E32',
  over: '#FF6B61',
  button: '#F2F2F2',
  buttonText: '#000000',
}

/** Home colors for the current light or dark setting. */
export function useHomeColors(): HomeColors {
  return useColorScheme() === 'dark' ? darkColors : colors
}

export const radius = {
  card: 20,
  tile: 18,
  pill: 32,
}

export const spacing = {
  screen: 24, // horizontal page gutter
  section: 28,
}

export const shadow = {
  shadowColor: '#000',
  shadowOpacity: 0.08,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 4,
}
