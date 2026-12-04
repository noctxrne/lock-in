import { StyleSheet, View } from "react-native";
import { useThemeTokens } from "@/theme";

export function ProgressBar({
  progress,
  tone = "brand",
  accessibilityLabel,
}: {
  progress: number;
  tone?: "brand" | "amber" | "danger";
  accessibilityLabel?: string;
}) {
  const tokens = useThemeTokens();
  const clamped = Math.max(0, Math.min(1, progress));
  const fillColor =
    tone === "amber"
      ? tokens.colors.accentAmber
      : tone === "danger"
        ? tokens.colors.danger
        : tokens.colors.brand;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[
        styles.track,
        {
          height: tokens.sizes.progressHeight,
          borderRadius: tokens.radius.pill,
          backgroundColor: tokens.colors.surfaceAlt,
        },
      ]}
    >
      <View
        style={[
          styles.fill,
          {
            width: `${clamped * 100}%`,
            borderRadius: tokens.radius.pill,
            backgroundColor: fillColor,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: "100%",
    overflow: "hidden",
  },
  fill: {
    height: "100%",
  },
});
