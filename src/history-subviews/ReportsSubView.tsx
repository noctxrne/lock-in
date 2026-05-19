import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { MonthBreakdownCard } from "@/components/MonthBreakdownCard";
import { ReportCard } from "@/components/ReportCard";
import { SectionHeader } from "@/components/SectionHeader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { ShortfallRow } from "@/components/ShortfallRow";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";
import { formatCompactDuration } from "@/utils/formatters";

export function ReportsSubView({
  onApplyOvertime,
}: {
  onApplyOvertime: (payload: { date: string; shortfallSec: number; offsetAppliedSec: number }) => void;
}) {
  const { state, setSelectedReportYear } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const summary = state.reportSummary;
  const [selectedYear, setSelectedYear] = useState(String(state.selectedReportYear));

  useEffect(() => {
    setSelectedYear(String(state.selectedReportYear));
  }, [state.selectedReportYear]);

  if (!summary) {
    return null;
  }

  return (
    <View style={styles.container}>
      <SegmentedControl
        options={state.reportYears.map(String)}
        value={selectedYear}
        onChange={(value) => {
          setSelectedYear(value);
          void setSelectedReportYear(Number(value));
        }}
      />
      <ReportCard value={formatCompactDuration(summary.totalWorkingHoursSec)} label="Total time worked" icon="clock" />
      <ReportCard value={String(summary.totalDaysWorked)} label="Days worked" icon="calendar" />
      <ReportCard
        value={summary.longestDayDate ? `${summary.longestDayDate} | ${formatCompactDuration(summary.longestDaySec)}` : "No data"}
        label="Longest day"
        icon="trending-up"
      />
      <ReportCard value={formatCompactDuration(summary.averageDailyHoursSec)} label="Average daily hours" icon="bar-chart-2" />
      <ReportCard value={`${summary.casualLeaveUsed}`} label="Casual Leaves Used" tone="success" icon="calendar" />
      <ReportCard value={`${summary.sickLeaveUsed}`} label="Sick Leaves Used" tone="success" icon="heart" />
      <View style={styles.section}>
        <SectionHeader icon="layers" title="Monthly Breakdown" subtitle="Month-by-month totals and balance" />
        {summary.months.map((month) => (
          <MonthBreakdownCard key={month.monthKey} month={month} />
        ))}
      </View>
      <View style={styles.section}>
        <SectionHeader icon="alert-circle" title="Shortfall Days" subtitle="Unresolved shortfall entries for the year" />
        {summary.shortfallDays.length === 0 ? (
          <Text style={{ color: tokens.colors.text.secondary }}>No shortfall days for this year.</Text>
        ) : (
          summary.shortfallDays.map((item) => (
            <ShortfallRow
              key={item.date}
              date={item.date}
              shortfallSec={item.shortfallSec}
              offsetAppliedSec={item.offsetAppliedSec}
              bankSec={0}
              onApply={() => onApplyOvertime(item)}
            />
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  section: {
    gap: 12,
  },
});
