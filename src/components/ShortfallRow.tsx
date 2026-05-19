import { Feather } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";
import { formatCompactDuration } from "@/utils/formatters";
import { Badge } from "./Badge";

export function ShortfallRow({
  date,
  shortfallSec,
  offsetAppliedSec,
  bankSec,
  onApply,
}: {
  date: string;
  shortfallSec: number;
  offsetAppliedSec: number;
  bankSec: number;
  onApply: () => void;
}) {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const remaining = Math.max(0, shortfallSec - offsetAppliedSec);
  const status = remaining === 0 ? "Offset" : offsetAppliedSec > 0 ? "Partially Offset" : "Unresolved";
  return (
    <View style={[styles.row, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}>
      <View style={styles.left}>
        <Text style={{ color: tokens.colors.text.primary, fontWeight: "600" }}>{date}</Text>
        <Text style={{ color: tokens.colors.warning }}>-{formatCompactDuration(remaining)}</Text>
      </View>
      <Badge label={status} tone={remaining === 0 ? "success" : "warning"} />
      <Pressable
        onPress={onApply}
        disabled={remaining === 0 || bankSec === 0}
        style={[styles.button, { backgroundColor: bankSec === 0 || remaining === 0 ? tokens.colors.background.tertiary : tokens.colors.accent }]}
      >
        <View style={styles.buttonContent}>
          <Feather name="corner-down-left" size={14} color="#FFFFFF" />
          <Text style={{ color: "#FFFFFF", fontWeight: "600" }}>Apply Overtime</Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  left: {
    gap: 4,
  },
  button: {
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 12,
  },
  buttonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
});
