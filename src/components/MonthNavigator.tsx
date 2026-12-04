import { Pressable, StyleSheet, Text, View } from "react-native";
import { useThemeTokens } from "@/theme";
import { AppIcon } from "./AppIcon";

export function MonthNavigator({
  label,
  onPrev,
  onNext,
  onOpenPicker,
  onToday,
  disabled = false,
}: {
  label: string;
  onPrev: () => void;
  onNext: () => void;
  onOpenPicker: () => void;
  onToday: () => void;
  disabled?: boolean;
}) {
  const tokens = useThemeTokens();

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Previous month"
        disabled={disabled}
        onPress={onPrev}
        style={({ pressed }) => [
          styles.arrowButton,
          {
            width: tokens.sizes.touchMin,
            height: tokens.sizes.touchMin,
            borderRadius: tokens.radius.pill,
            backgroundColor: pressed ? tokens.colors.surfaceAlt : "transparent",
            opacity: disabled ? 0.45 : 1,
          },
        ]}
      >
        <AppIcon name="chevron-left" size="inline" color={tokens.colors.ink} />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, jump to month`}
        disabled={disabled}
        onPress={onOpenPicker}
        style={({ pressed }) => [
          styles.centerLabel,
          {
            minHeight: tokens.sizes.touchMin,
            paddingHorizontal: tokens.spacing.sm,
            borderRadius: tokens.radius.control,
            backgroundColor: pressed ? tokens.colors.surfaceAlt : "transparent",
          },
        ]}
      >
        <Text numberOfLines={1} style={[tokens.typography.heading, { color: tokens.colors.ink }]}>
          {label}
        </Text>
      </Pressable>

      <View style={styles.rightControls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          disabled={disabled}
          onPress={onNext}
          style={({ pressed }) => [
            styles.arrowButton,
            {
              width: tokens.sizes.touchMin,
              height: tokens.sizes.touchMin,
              borderRadius: tokens.radius.pill,
              backgroundColor: pressed ? tokens.colors.surfaceAlt : "transparent",
              opacity: disabled ? 0.45 : 1,
            },
          ]}
        >
          <AppIcon name="chevron-right" size="inline" color={tokens.colors.ink} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Jump to today"
          disabled={disabled}
          onPress={onToday}
          style={({ pressed }) => [
            styles.todayButton,
            {
              minHeight: tokens.sizes.touchMin,
              paddingHorizontal: tokens.spacing.sm,
              borderRadius: tokens.radius.control,
              backgroundColor: pressed ? tokens.colors.brandTint : "transparent",
              opacity: disabled ? 0.45 : 1,
            },
          ]}
        >
          <Text style={[tokens.typography.secondaryStrong, { color: tokens.colors.brand }]}>
            Today
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  arrowButton: {
    alignItems: "center",
    justifyContent: "center",
  },
  centerLabel: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  rightControls: {
    flexDirection: "row",
    alignItems: "center",
  },
  todayButton: {
    alignItems: "center",
    justifyContent: "center",
  },
});
