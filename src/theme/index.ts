import { darkColors, lightColors } from "./colors";
import { spacing } from "./spacing";
import { typography } from "./typography";
import { motion } from "./motion";

export function useThemeTokens(darkMode: boolean) {
  return {
    colors: darkMode ? darkColors : lightColors,
    spacing,
    typography,
    motion,
    radius: {
      sm: 8,
      card: 14,
      md: 16,
      lg: 20,
      button: 14,
      input: 10,
      pill: 999,
      sheet: 20,
    },
  };
}
