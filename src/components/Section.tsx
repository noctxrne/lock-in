import { PropsWithChildren } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useThemeTokens } from "@/theme";

export function Section({
  title,
  eyebrow,
  actionLabel,
  onActionPress,
  card = false,
  children,
}: PropsWithChildren<{
  title?: string;
  eyebrow?: string;
  actionLabel?: string;
  onActionPress?: () => void;
  card?: boolean;
}>) {
  const tokens = useThemeTokens();

  return (
    <View style={[styles.wrapper, { gap: tokens.spacing.sm }]}>
      {eyebrow || title ? (
        <View style={[styles.headerRow, { paddingHorizontal: tokens.spacing.xs }]}>
          {eyebrow ? (
            <Text
              numberOfLines={1}
              style={[
                tokens.typography.label,
                styles.eyebrow,
                { color: tokens.colors.inkMuted },
              ]}
            >
              {eyebrow}
            </Text>
          ) : (
            <Text
              numberOfLines={1}
              style={[tokens.typography.heading, { color: tokens.colors.ink, flex: 1 }]}
            >
              {title}
            </Text>
          )}
          {actionLabel && onActionPress ? (
            <Pressable
              accessibilityRole="button"
              onPress={onActionPress}
              hitSlop={tokens.spacing.sm}
              style={({ pressed }) => [
                styles.actionBtn,
                {
                  minHeight: tokens.sizes.touchMin,
                  paddingHorizontal: tokens.spacing.sm,
                  marginRight: -tokens.spacing.sm,
                  borderRadius: tokens.radius.control,
                  backgroundColor: pressed ? tokens.colors.brandTint : "transparent",
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Text style={[tokens.typography.secondaryStrong, { color: tokens.colors.brand }]}>
                {actionLabel}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {card ? (
        <View
          style={[
            styles.card,
            {
              backgroundColor: tokens.colors.surface,
              borderColor: tokens.colors.line,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          {children}
        </View>
      ) : (
        children
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: "100%",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 24,
  },
  eyebrow: {
    textTransform: "uppercase",
    flex: 1,
  },
  actionBtn: {
    justifyContent: "center",
    alignItems: "center",
    marginVertical: -10,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
});
