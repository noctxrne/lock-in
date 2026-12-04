import { StyleSheet, Text, View } from "react-native";
import { useThemeTokens } from "@/theme";
import { AppIcon, AppIconName } from "./AppIcon";
import { Button } from "./Button";

export function EmptyState({
  icon,
  heading,
  body,
  actionLabel,
  onAction,
  compact = false,
}: {
  icon: AppIconName;
  heading: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}) {
  const tokens = useThemeTokens();

  return (
    <View
      style={[
        styles.container,
        {
          paddingVertical: compact ? tokens.spacing.sm : tokens.spacing.xl,
          paddingHorizontal: tokens.spacing.lg,
          gap: compact ? tokens.spacing.xs : tokens.spacing.sm,
        },
      ]}
    >
      <AppIcon name={icon} size="empty" color={tokens.colors.inkMuted} />
      <Text style={[tokens.typography.heading, styles.centeredText, { color: tokens.colors.ink }]}>
        {heading}
      </Text>
      <Text style={[tokens.typography.secondary, styles.centeredText, { color: tokens.colors.inkMuted }]}>
        {body}
      </Text>
      {actionLabel && onAction ? (
        <View style={{ marginTop: tokens.spacing.xs }}>
          <Button label={actionLabel} variant="ghost" size="compact" onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  centeredText: {
    textAlign: "center",
  },
});
