import { useColorScheme } from 'react-native';

import { darkPalette, lightPalette, radii, spacing, typography, type ColorPalette } from './tokens';

export interface AppTheme {
  colors: ColorPalette;
  isDark: boolean;
  spacing: typeof spacing;
  radii: typeof radii;
  typography: typeof typography;
}

/**
 * Strictly follows OS appearance via React Native's useColorScheme().
 * Do not add any manual dark/light theme override or toggle.
 */
export function useAppTheme(): AppTheme {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  return {
    colors: isDark ? darkPalette : lightPalette,
    isDark,
    spacing,
    radii,
    typography,
  };
}
