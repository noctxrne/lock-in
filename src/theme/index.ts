import React, { createContext, useContext } from "react";
import { useWindowDimensions } from "react-native";
import { getThemeTokens, sizes, spacing, ThemeTokens } from "./tokens";

export * from "./tokens";

const ThemeModeContext = createContext<boolean>(false);

export function ThemeModeProvider({
  darkMode,
  children,
}: {
  darkMode: boolean;
  children: React.ReactNode;
}) {
  return React.createElement(ThemeModeContext.Provider, { value: darkMode }, children);
}

export function useThemeTokens(darkModeOverride?: boolean): ThemeTokens {
  const contextDarkMode = useContext(ThemeModeContext);
  const effectiveDarkMode = darkModeOverride ?? contextDarkMode;
  return getThemeTokens(effectiveDarkMode);
}

export function useScreenHorizontalPadding(): number {
  const { width } = useWindowDimensions();
  return width >= sizes.wideBreakpoint ? spacing.screenWide : spacing.screen;
}
