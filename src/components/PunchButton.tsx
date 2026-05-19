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
  const backgroundColor =
    variant === "primary"
      ? tokens.colors.accent
      : variant === "danger"
        ? tokens.colors.danger
        : "transparent";
  const borderColor =
    variant === "secondary" ? tokens.colors.border : backgroundColor;
  const textColor = variant === "secondary" ? tokens.colors.text.primary : "#FFFFFF";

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
          opacity: disabled ? 0.5 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
      ]}
    >
      <View style={styles.content}>
        {icon ? (
          <View style={styles.iconSlot}>
            <Feather name={icon} size={size === "compact" ? 14 : 16} color={textColor} />
          </View>
        ) : null}
        <Text style={[styles.label, size === "compact" ? styles.labelCompact : null, { color: textColor }]}>{label}</Text>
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
    borderRadius: 12,
    paddingHorizontal: 16,
  },
  buttonCompact: {
    minHeight: 42,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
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
    width: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});
