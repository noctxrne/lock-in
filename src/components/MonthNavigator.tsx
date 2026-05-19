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

  return (
    <View style={[styles.header, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}>
      <Pressable
        disabled={disabled}
        onPress={onPrev}
        style={[styles.navButton, { backgroundColor: tokens.colors.background.tertiary, borderColor: tokens.colors.border, opacity: disabled ? 0.5 : 1 }]}
      >
        <Feather name="chevron-left" size={16} color={tokens.colors.text.secondary} />
        <Text style={[styles.navLabel, { color: tokens.colors.text.primary }]}>Prev</Text>
      </Pressable>

      <Pressable onPress={onOpenPicker} style={styles.centerBlock}>
        <Text style={[styles.monthLabel, { color: tokens.colors.text.primary }]}>{label}</Text>
        <Text style={[styles.helperLabel, { color: tokens.colors.text.secondary }]}>{helperLabel}</Text>
      </Pressable>

      <View style={styles.rightGroup}>
        <Pressable
          disabled={disabled}
          onPress={onToday}
          style={[styles.todayButton, { borderColor: tokens.colors.border, opacity: disabled ? 0.5 : 1 }]}
        >
          <Text style={[styles.todayLabel, { color: tokens.colors.text.primary }]}>Today</Text>
        </Pressable>
        <Pressable
          disabled={disabled}
          onPress={onNext}
          style={[styles.navButton, { backgroundColor: tokens.colors.background.tertiary, borderColor: tokens.colors.border, opacity: disabled ? 0.5 : 1 }]}
        >
          <Text style={[styles.navLabel, { color: tokens.colors.text.primary }]}>Next</Text>
          <Feather name="chevron-right" size={16} color={tokens.colors.text.secondary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 64,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  navButton: {
    minHeight: 40,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  navLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
  centerBlock: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  monthLabel: {
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  helperLabel: {
    fontSize: 11,
    fontWeight: "500",
  },
  rightGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  todayButton: {
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  todayLabel: {
    fontSize: 13,
    fontWeight: "600",
  },
});
