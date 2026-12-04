import { Platform } from "react-native";

const monoFamily = Platform.select({
  ios: "Menlo",
  android: "monospace",
  default: "monospace",
});

export const typography = {
  heroClock: {
    fontSize: 34,
    fontWeight: "700" as const,
    lineHeight: 40,
    letterSpacing: -0.5,
    fontFamily: monoFamily,
    fontVariant: ["tabular-nums"] as ("tabular-nums")[],
  },
  timer: {
    fontSize: 30,
    fontWeight: "700" as const,
    lineHeight: 36,
    letterSpacing: -0.25,
    fontFamily: monoFamily,
    fontVariant: ["tabular-nums"] as ("tabular-nums")[],
  },
  monoMd: {
    fontSize: 14,
    fontWeight: "600" as const,
    lineHeight: 20,
    fontFamily: monoFamily,
    fontVariant: ["tabular-nums"] as ("tabular-nums")[],
  },
  monoSm: {
    fontSize: 12,
    fontWeight: "600" as const,
    lineHeight: 16,
    fontFamily: monoFamily,
    fontVariant: ["tabular-nums"] as ("tabular-nums")[],
  },
  screenTitle: {
    fontSize: 18,
    fontWeight: "700" as const,
    lineHeight: 24,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: "600" as const,
    lineHeight: 22,
  },
  body: {
    fontSize: 14,
    fontWeight: "400" as const,
    lineHeight: 20,
  },
  bodySm: {
    fontSize: 12,
    fontWeight: "400" as const,
    lineHeight: 16,
    letterSpacing: 0.1,
  },
  label: {
    fontSize: 14,
    fontWeight: "600" as const,
    lineHeight: 20,
    letterSpacing: 0.1,
  },
  badge: {
    fontSize: 11,
    fontWeight: "600" as const,
    lineHeight: 14,
    letterSpacing: 0.2,
  },
};
