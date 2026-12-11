import { Pressable, StyleSheet, Text, View } from "react-native";
import { useScreenHorizontalPadding, useThemeTokens } from "@/theme";
import { AppIcon, AppIconName } from "./AppIcon";

export type HeaderRightAction =
  | {
      kind: "icon";
      icon: AppIconName;
      accessibilityLabel: string;
      onPress: () => void;
    }
  | {
      kind: "text";
      label: string;
      icon?: AppIconName;
      accessibilityLabel?: string;
      onPress: () => void;
    };

export function AppHeader({
  title,
  subtitle,
  rightAction,
}: {
  title: string;
  subtitle?: string;
  rightAction?: HeaderRightAction;
}) {
  const tokens = useThemeTokens();
  const horizontalPadding = useScreenHorizontalPadding();

  return (
    <View
      style={[
        styles.header,
        {
          minHeight: tokens.sizes.headerHeight,
          paddingHorizontal: horizontalPadding,
          backgroundColor: tokens.colors.bg,
          borderBottomColor: tokens.colors.line,
        },
      ]}
    >
      <View
        style={[
          styles.titleBlock,
          { paddingRight: rightAction ? tokens.spacing.md : 0 },
        ]}
      >
        <Text
          numberOfLines={1}
          style={[tokens.typography.title, { color: tokens.colors.ink }]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            numberOfLines={1}
            style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {rightAction ? (
        rightAction.kind === "icon" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={rightAction.accessibilityLabel}
            onPress={rightAction.onPress}
            hitSlop={tokens.spacing.xs}
            style={({ pressed }) => [
              styles.iconHitArea,
              {
                minWidth: tokens.sizes.touchMin,
                minHeight: tokens.sizes.touchMin,
                borderRadius: tokens.radius.pill,
                backgroundColor: pressed ? tokens.colors.surfaceAlt : "transparent",
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <AppIcon name={rightAction.icon} size="header" color={tokens.colors.ink} />
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={rightAction.accessibilityLabel ?? rightAction.label}
            onPress={rightAction.onPress}
            style={({ pressed }) => [
              styles.textHitArea,
              {
                minHeight: tokens.sizes.touchMin,
                paddingHorizontal: tokens.spacing.sm,
                marginRight: -tokens.spacing.sm,
                borderRadius: tokens.radius.control,
                backgroundColor: pressed ? tokens.colors.brandTint : "transparent",
                gap: tokens.spacing.xs,
              },
            ]}
          >
            <Text style={[tokens.typography.secondaryStrong, { color: tokens.colors.brand }]}>
              {rightAction.label}
            </Text>
            {rightAction.icon ? (
              <AppIcon name={rightAction.icon} size="inline" color={tokens.colors.brand} />
            ) : null}
          </Pressable>
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
  },
  titleBlock: {
    flex: 1,
    justifyContent: "center",
    gap: 2,
  },
  iconHitArea: {
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  textHitArea: {
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
});
