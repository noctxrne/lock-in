import { StyleSheet, Text, View } from "react-native";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

export function Badge({
  label,
  tone = "default",
  dot = false,
}: {
  label: string;
  tone?: "default" | "accent" | "success" | "warning" | "danger" | "purple";
  dot?: boolean;
}) {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);

  const toneMap = {
    default: {
      bg: tokens.colors.surfaceContainer,
      text: tokens.colors.onSurfaceVariant,
      dot: tokens.colors.outline,
    },
    accent: {
      bg: tokens.colors.accentContainer,
      text: tokens.colors.onAccentContainer,
      dot: tokens.colors.accent,
    },
    success: {
      bg: tokens.colors.successContainer,
      text: tokens.colors.onSuccessContainer,
      dot: tokens.colors.success,
    },
    warning: {
      bg: tokens.colors.warningContainer,
      text: tokens.colors.onWarningContainer,
      dot: tokens.colors.warning,
    },
    danger: {
      bg: tokens.colors.errorContainer,
      text: tokens.colors.onErrorContainer,
      dot: tokens.colors.danger,
    },
    purple: {
      bg: tokens.colors.leaveContainer,
      text: tokens.colors.onLeaveContainer,
      dot: tokens.colors.leave,
    },
  };

  const palette = toneMap[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      {dot ? <View style={[styles.dot, { backgroundColor: palette.dot }]} /> : null}
      <Text style={[tokens.typography.badge, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
});
