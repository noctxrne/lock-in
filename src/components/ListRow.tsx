import { Pressable, StyleSheet, Text, View } from "react-native";
import { useThemeTokens } from "@/theme";
import { AppIcon, AppIconName } from "./AppIcon";

export function ListRow({
  title,
  subtitle,
  trailing,
  trailingSubtext,
  leadingDotColor,
  leadingIcon,
  chevron = false,
  onPress,
  showDivider = true,
  dividerInset = 0,
  errorText,
  accessibilityLabel,
  titleNumberOfLines,
  rowPaddingHorizontal,
}: {
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  trailingSubtext?: string;
  leadingDotColor?: string;
  leadingIcon?: AppIconName;
  chevron?: boolean;
  onPress?: () => void;
  showDivider?: boolean;
  dividerInset?: number;
  errorText?: string;
  accessibilityLabel?: string;
  titleNumberOfLines?: number;
  rowPaddingHorizontal?: number;
}) {
  const tokens = useThemeTokens();
  const hPad = rowPaddingHorizontal ?? tokens.spacing.lg;

  const rowContent = (
    <View
      style={[
        styles.row,
        {
          minHeight: 56,
          paddingHorizontal: hPad,
          paddingVertical: tokens.spacing.md,
          gap: tokens.spacing.md,
        },
      ]}
    >
      {leadingDotColor ? (
        <View
          style={[
            styles.dot,
            {
              width: tokens.sizes.dot,
              height: tokens.sizes.dot,
              borderRadius: tokens.radius.pill,
              backgroundColor: leadingDotColor,
            },
          ]}
        />
      ) : leadingIcon ? (
        <AppIcon name={leadingIcon} size="inline" color={tokens.colors.inkMuted} />
      ) : null}

      <View style={styles.textBlock}>
        <Text
          numberOfLines={titleNumberOfLines}
          style={[tokens.typography.bodyMedium, { color: tokens.colors.ink }]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
            {subtitle}
          </Text>
        ) : null}
        {errorText ? (
          <Text style={[tokens.typography.secondary, styles.errorText, { color: tokens.colors.danger }]}>
            {errorText}
          </Text>
        ) : null}
      </View>

      {trailing || trailingSubtext || chevron ? (
        <View style={[styles.trailingWrap, { gap: tokens.spacing.sm }]}>
          {trailing}
          {trailingSubtext ? (
            <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
              {trailingSubtext}
            </Text>
          ) : null}
          {chevron ? (
            <AppIcon name="chevron-right" size="inline" color={tokens.colors.inkMuted} />
          ) : null}
        </View>
      ) : null}
    </View>
  );

  return (
    <View>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? title}
          onPress={onPress}
          style={({ pressed }) => ({
            backgroundColor: pressed ? tokens.colors.surfaceAlt : "transparent",
          })}
        >
          {rowContent}
        </Pressable>
      ) : (
        rowContent
      )}
      {showDivider ? (
        <View
          style={[
            styles.divider,
            {
              backgroundColor: tokens.colors.line,
              marginLeft: dividerInset,
            },
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dot: {
    flexShrink: 0,
  },
  textBlock: {
    flex: 1,
    gap: 2,
  },
  errorText: {
    marginTop: 2,
  },
  trailingWrap: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 0,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
});
