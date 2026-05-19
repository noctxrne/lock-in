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
      card: 16,
      button: 12,
      input: 10,
      pill: 20,
      sheet: 20,
    },
  };
}
