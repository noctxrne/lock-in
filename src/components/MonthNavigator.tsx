import { Feather } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

export function MonthNavigator({
  label,
  helperLabel = "Tap to jump",
  onPrev,
  onNext,
  onOpenPicker,
  onToday,
  disabled = false,
}: {
  label: string;
  helperLabel?: string;
  onPrev: () => void;
  onNext: () => void;
  onOpenPicker: () => void;
  onToday: () => void;
  disabled?: boolean;
}) {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const darkMode = state.settings.darkMode;

  return (
    <View
      style={[
        styles.header,
        {
          backgroundColor: darkMode ? tokens.colors.surfaceLow : tokens.colors.surfaceLowest,
          borderColor: tokens.colors.outlineVariant,
          borderRadius: tokens.radius.card,
        },
      ]}
    >
      <Pressable
        accessibilityLabel="Previous month"
        disabled={disabled}
        onPress={onPrev}
        style={[
          styles.iconButton,
          {
            backgroundColor: darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow,
            borderRadius: tokens.radius.sm,
            opacity: disabled ? 0.5 : 1,
          },
        ]}
      >
        <Feather name="chevron-left" size={20} color={tokens.colors.onSurface} />
      </Pressable>

      <Pressable onPress={onOpenPicker} style={styles.centerBlock}>
        <Text style={[tokens.typography.sectionHeading, { color: tokens.colors.onSurface, textAlign: "center" }]}>
          {label}
        </Text>
        <Text style={[tokens.typography.badge, { color: tokens.colors.outline, fontWeight: "500" }]}>
          {helperLabel}
        </Text>
      </Pressable>

      <View style={styles.rightGroup}>
        <Pressable
          disabled={disabled}
          onPress={onToday}
          style={[
            styles.todayButton,
            {
              backgroundColor: tokens.colors.secondaryContainer,
              opacity: disabled ? 0.5 : 1,
            },
          ]}
        >
          <Text style={[tokens.typography.badge, { color: tokens.colors.onSecondaryContainer }]}>
            Today
          </Text>
        </Pressable>
        <Pressable
          accessibilityLabel="Next month"
          disabled={disabled}
          onPress={onNext}
          style={[
            styles.iconButton,
            {
              backgroundColor: darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow,
              borderRadius: tokens.radius.sm,
              opacity: disabled ? 0.5 : 1,
            },
          ]}
        >
          <Feather name="chevron-right" size={20} color={tokens.colors.onSurface} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 60,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  centerBlock: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  rightGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  todayButton: {
    minHeight: 32,
    paddingHorizontal: 11,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
});
