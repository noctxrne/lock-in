import { useAppContext } from "@/context/AppContext";

export function useReportData() {
  const { state, setSelectedReportYear } = useAppContext();
  return {
    reportSummary: state.reportSummary,
    reportYears: state.reportYears,
    selectedYear: state.selectedReportYear,
    setSelectedYear: setSelectedReportYear,
  };
}
