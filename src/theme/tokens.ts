import { Easing, Platform } from "react-native";

export type ColorTokens = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  line: string;
  lineStrong: string;
  ink: string;
  inkMuted: string;
  brand: string;
  brandTint: string;
  onBrand: string;
  accentAmber: string;
  accentBlue: string;
  danger: string;
  amberTint: string;
  blueTint: string;
  dangerTint: string;
  scrim: string;
  shadowColor: string;
};

export const lightColors: ColorTokens = {
  bg: "#F6F7F5",
  surface: "#FFFFFF",
  surfaceAlt: "#ECEFEC",
  line: "#E4E8E4",
  lineStrong: "#D3D9D5",
  ink: "#12181A",
  inkMuted: "#5B6764",
  brand: "#0E5C55",
  brandTint: "#E3F0ED",
  onBrand: "#FFFFFF",
  accentAmber: "#8A5A10",
  accentBlue: "#1D4E9E",
  danger: "#B42318",
  amberTint: "#F5EDE0",
  blueTint: "#E8EFF9",
  dangerTint: "#F9EAE8",
  scrim: "rgba(18, 24, 26, 0.45)",
  shadowColor: "#000000",
};

export const darkColors: ColorTokens = {
  bg: "#0E1211",
  surface: "#161C1B",
  surfaceAlt: "#1E2524",
  line: "#2A3331",
  lineStrong: "#3A4644",
  ink: "#E8EDEB",
  inkMuted: "#9AA6A3",
  brand: "#4EC9B8",
  brandTint: "#16302C",
  onBrand: "#062B27",
  accentAmber: "#E0A94A",
  accentBlue: "#7FA9F0",
  danger: "#F0776C",
  amberTint: "#2A2316",
  blueTint: "#182334",
  dangerTint: "#301B19",
  scrim: "rgba(0, 0, 0, 0.6)",
  shadowColor: "#000000",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  "2xl": 32,
  "3xl": 48,
  screen: 16,
  screenWide: 20,
  sectionGap: 24,
  cardPadding: 16,
  rowGap: 8,
} as const;

export const radius = {
  control: 10,
  card: 16,
  sheet: 24,
  pill: 999,
} as const;

export const sizes = {
  headerHeight: 56,
  navBarHeight: 64,
  navPillWidth: 56,
  navPillHeight: 30,
  touchMin: 44,
  buttonPrimaryHeight: 52,
  buttonSecondaryHeight: 44,
  segmentedHeight: 40,
  stepperButton: 36,
  progressHeight: 8,
  dot: 8,
  calendarDot: 4,
  calendarDayCircle: 30,
  stickySectionHeader: 32,
  sheetHandleWidth: 36,
  sheetHandleHeight: 4,
  iconInline: 20,
  iconNav: 22,
  iconHeader: 24,
  iconEmpty: 40,
  badgeDot: 6,
  tagHeight: 24,
  wideBreakpoint: 414,
  narrowBreakpoint: 340,
} as const;

export const tabularNumsStyle = {
  fontVariant: ["tabular-nums"] as ("tabular-nums")[],
  ...(Platform.OS === "web" ? ({ fontFeatureSettings: "'tnum'" } as Record<string, unknown>) : {}),
};

export const typography = {
  clock: {
    fontSize: 56,
    lineHeight: 60,
    fontWeight: "600" as const,
    letterSpacing: -1.12,
    ...tabularNumsStyle,
  },
  display: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: "600" as const,
    letterSpacing: -0.28,
    ...tabularNumsStyle,
  },
  title: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "600" as const,
    letterSpacing: -0.22,
  },
  heading: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "600" as const,
    letterSpacing: 0,
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "400" as const,
    letterSpacing: 0,
  },
  bodyMedium: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "500" as const,
    letterSpacing: 0,
  },
  secondary: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "400" as const,
    letterSpacing: 0,
  },
  secondaryMedium: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500" as const,
    letterSpacing: 0,
  },
  secondaryStrong: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600" as const,
    letterSpacing: 0,
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600" as const,
    letterSpacing: 0.48,
  },
  micro: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "600" as const,
    letterSpacing: 0,
  },
} as const;

export const elevation = {
  shadow: {
    shadowColor: lightColors.shadowColor,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 4,
    ...(Platform.OS === "web"
      ? ({ boxShadow: "0 1px 2px rgba(0,0,0,0.05), 0 8px 24px rgba(0,0,0,0.06)" } as Record<string, unknown>)
      : {}),
  },
} as const;

export const motion = {
  micro: 150,
  state: 220,
  sheet: 280,
  easeOutCubic: Easing.out(Easing.cubic),
} as const;

export type ThemeTokens = {
  darkMode: boolean;
  colors: ColorTokens;
  spacing: typeof spacing;
  radius: typeof radius;
  sizes: typeof sizes;
  typography: typeof typography;
  tabularNums: typeof tabularNumsStyle;
  elevation: typeof elevation;
  motion: typeof motion;
};

function buildThemeTokens(darkMode: boolean): ThemeTokens {
  return Object.freeze({
    darkMode,
    colors: darkMode ? darkColors : lightColors,
    spacing,
    radius,
    sizes,
    typography,
    tabularNums: tabularNumsStyle,
    elevation,
    motion,
  });
}

const LIGHT_THEME_TOKENS = buildThemeTokens(false);
const DARK_THEME_TOKENS = buildThemeTokens(true);

export function getThemeTokens(darkMode: boolean): ThemeTokens {
  return darkMode ? DARK_THEME_TOKENS : LIGHT_THEME_TOKENS;
}
