import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useThemeTokens } from "@/theme";
import { AppIcon, AppIconName } from "./AppIcon";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "dangerText";
export type ButtonSize = "regular" | "compact";

export function Button({
  label,
  variant = "primary",
  size = "regular",
  icon,
  onPress,
  disabled = false,
  fullWidth = false,
  flex = false,
  accessibilityLabel,
  style,
}: {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: AppIconName;
  onPress: () => void;
  disabled?: boolean;
  fullWidth?: boolean;
  flex?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const tokens = useThemeTokens();
  const reducedMotion = useReducedMotion();

  const isPrimary = variant === "primary";
  const isSecondary = variant === "secondary";
  const isDangerText = variant === "dangerText";
  const isGhost = variant === "ghost";

  const height =
    isPrimary && size === "regular"
      ? tokens.sizes.buttonPrimaryHeight
      : tokens.sizes.buttonSecondaryHeight;

  const borderRadius =
    isPrimary || isSecondary
      ? size === "compact"
        ? tokens.radius.control
        : tokens.radius.card
      : tokens.radius.control;

  const horizontalPadding =
    isGhost || isDangerText
      ? size === "compact"
        ? tokens.spacing.sm
        : tokens.spacing.md
      : size === "compact"
        ? tokens.spacing.md
        : tokens.spacing.lg;

  const textColor = isPrimary
    ? tokens.colors.onBrand
    : isDangerText
      ? tokens.colors.danger
      : isGhost
        ? tokens.colors.brand
        : tokens.colors.ink;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: height,
          borderRadius,
          paddingHorizontal: horizontalPadding,
          backgroundColor: isPrimary
            ? tokens.colors.brand
            : isSecondary
              ? pressed
                ? tokens.colors.surfaceAlt
                : tokens.colors.surface
              : pressed
                ? isDangerText
                  ? tokens.colors.dangerTint
                  : tokens.colors.brandTint
                : "transparent",
          borderWidth: isSecondary ? 1 : 0,
          borderColor: isSecondary ? tokens.colors.lineStrong : "transparent",
          opacity: disabled ? 0.45 : pressed && isPrimary ? 0.88 : 1,
          transform: reducedMotion ? undefined : [{ scale: pressed && !disabled ? 0.985 : 1 }],
        },
        fullWidth ? styles.fullWidth : null,
        flex ? styles.flex : null,
        style,
      ]}
    >
      <View style={[styles.content, { gap: tokens.spacing.sm }]}>
        {icon ? <AppIcon name={icon} size="inline" color={textColor} /> : null}
        <Text
          numberOfLines={1}
          style={[
            size === "compact" ? tokens.typography.secondaryStrong : tokens.typography.heading,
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
  base: {
    alignItems: "center",
    justifyContent: "center",
  },
  fullWidth: {
    width: "100%",
  },
  flex: {
    flex: 1,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
});
