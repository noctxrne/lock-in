import { StyleSheet, Text, View } from "react-native";
import { useThemeTokens } from "@/theme";

export type TagTone = "neutral" | "brand" | "amber" | "blue" | "danger";

export function Tag({
  label,
  tone = "neutral",
  dot = false,
}: {
  label: string;
  tone?: TagTone;
  dot?: boolean;
}) {
  const tokens = useThemeTokens();

  const palette =
    tone === "brand"
      ? { bg: tokens.colors.brandTint, text: tokens.colors.brand }
      : tone === "amber"
        ? { bg: tokens.colors.amberTint, text: tokens.colors.accentAmber }
        : tone === "blue"
          ? { bg: tokens.colors.blueTint, text: tokens.colors.accentBlue }
          : tone === "danger"
            ? { bg: tokens.colors.dangerTint, text: tokens.colors.danger }
            : { bg: tokens.colors.surfaceAlt, text: tokens.colors.inkMuted };

  return (
    <View
      style={[
        styles.tag,
        {
          minHeight: tokens.sizes.tagHeight,
          borderRadius: tokens.radius.pill,
          paddingHorizontal: tokens.spacing.md,
          gap: tokens.spacing.sm,
          backgroundColor: palette.bg,
        },
      ]}
    >
      {dot ? (
        <View
          style={{
            width: tokens.sizes.dot,
            height: tokens.sizes.dot,
            borderRadius: tokens.radius.pill,
            backgroundColor: palette.text,
          }}
        />
      ) : null}
      <Text
        numberOfLines={1}
        style={[tokens.typography.label, { color: palette.text }]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
  },
});
