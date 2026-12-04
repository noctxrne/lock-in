import { Feather } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

export function PunchButton({
  label,
  variant = "primary",
  onPress,
  disabled,
  icon,
  size = "regular",
}: {
  label: string;
  variant?: "primary" | "secondary" | "danger";
  onPress: () => void;
  disabled?: boolean;
  icon?: keyof typeof Feather.glyphMap;
  size?: "regular" | "compact";
}) {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const darkMode = state.settings.darkMode;

  const backgroundColor =
    variant === "primary"
      ? disabled
        ? tokens.colors.surfaceHigh
        : tokens.colors.primary
      : variant === "danger"
        ? size === "compact"
          ? tokens.colors.errorContainer
          : tokens.colors.danger
        : darkMode
          ? tokens.colors.surfaceLow
          : tokens.colors.surfaceLowest;

  const borderColor =
    variant === "primary"
      ? disabled
        ? tokens.colors.outlineVariant
        : tokens.colors.primary
      : variant === "danger"
        ? size === "compact"
          ? tokens.colors.errorContainer
          : tokens.colors.danger
        : tokens.colors.outlineVariant;

  const textColor =
    variant === "primary"
      ? disabled
        ? tokens.colors.onSurfaceVariant
        : tokens.colors.onPrimary
      : variant === "danger"
        ? size === "compact"
          ? tokens.colors.onErrorContainer
          : tokens.colors.onDanger
        : tokens.colors.onSurface;

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        size === "compact" ? styles.buttonCompact : null,
        {
          backgroundColor,
          borderColor,
          borderRadius: size === "compact" ? tokens.radius.sm : tokens.radius.button,
          opacity: disabled ? 0.72 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
      ]}
    >
      <View style={styles.content}>
        {icon ? (
          <View style={styles.iconSlot}>
            <Feather name={icon} size={size === "compact" ? 14 : 17} color={textColor} />
          </View>
        ) : null}
        <Text
          style={[
            styles.label,
            size === "compact" ? styles.labelCompact : null,
            { color: textColor },
          ]}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flex: 1,
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  buttonCompact: {
    minHeight: 42,
    paddingHorizontal: 12,
  },
  label: {
    fontSize: 15,
    fontWeight: "600",
    letterSpacing: 0.1,
  },
  labelCompact: {
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  iconSlot: {
    width: 17,
    alignItems: "center",
    justifyContent: "center",
  },
});
