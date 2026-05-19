import { StyleSheet, Text, View } from "react-native";
import { ReportMonth } from "@/types";
import { formatCompactDuration, formatSignedDuration } from "@/utils/formatters";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

export function MonthBreakdownCard({ month }: { month: ReportMonth }) {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const netColor =
    month.netBalanceSec > 0 ? tokens.colors.success : month.netBalanceSec < 0 ? tokens.colors.warning : tokens.colors.text.secondary;

  return (
    <View style={[styles.card, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}>
      <Text style={[styles.title, { color: tokens.colors.text.primary }]}>{month.monthLabel}</Text>
      <Text style={{ color: tokens.colors.text.secondary }}>{month.daysWorked} days worked</Text>
      <Text style={{ color: tokens.colors.text.primary }}>{formatCompactDuration(month.totalWorkingHoursSec)}</Text>
      <Text style={{ color: tokens.colors.success }}>Overtime {formatSignedDuration(month.overtimeSec)}</Text>
      <Text style={{ color: tokens.colors.warning }}>Shortfall {formatSignedDuration(-month.shortfallSec)}</Text>
      <Text style={{ color: netColor }}>Net {formatSignedDuration(month.netBalanceSec)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 6,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
  },
});
