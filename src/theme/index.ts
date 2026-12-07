import { darkColors, lightColors } from "./colors";
import { spacing } from "./spacing";
import { typography } from "./typography";
import { motion } from "./motion";

const RADIUS = Object.freeze({
  card: 16,
  button: 12,
  input: 10,
  pill: 20,
  sheet: 20,
});

const LIGHT_TOKENS = Object.freeze({
  colors: lightColors,
  spacing,
  typography,
  motion,
  radius: RADIUS,
});

const DARK_TOKENS = Object.freeze({
  colors: darkColors,
  spacing,
  typography,
  motion,
  radius: RADIUS,
});

export function useThemeTokens(darkMode: boolean) {
  return darkMode ? DARK_TOKENS : LIGHT_TOKENS;
}
