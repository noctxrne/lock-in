import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { CalendarGrid } from "@/components/CalendarGrid";
import { EmptyState } from "@/components/EmptyState";
import { ListRow } from "@/components/ListRow";
import { SessionCard } from "@/components/SessionCard";
import { Tag } from "@/components/Tag";
import { useAppContext } from "@/context/AppContext";
import { DayNoteModal } from "@/modals/DayNoteModal";
import { useThemeTokens } from "@/theme";
import { formatDateLabel, formatHoursMinutes } from "@/utils/formatters";
import { getLeaveTypeLabel, getLeaveTypeTone } from "@/utils/leaveUtils";

export function CalendarSubView({
  selectedDate,
  onSelectDate,
  onOverlayVisibilityChange,
  onEditSession,
  onDeleteSession,
  onCreateSession,
  onAssignDayType,
}: {
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
  onOverlayVisibilityChange?: (visible: boolean) => void;
  onEditSession: (sessionId: number) => void;
  onDeleteSession: (sessionId: number) => void;
  onCreateSession: (date: string) => void;
  onAssignDayType: (date: string) => void;
}) {
  const { state, actions } = useAppContext();
  const tokens = useThemeTokens();
  const [noteModalVisible, setNoteModalVisible] = useState(false);
  const [symbolsSheetVisible, setSymbolsSheetVisible] = useState(false);

  const selectedSummary = useMemo(
    () => state.daySummaries.find((item) => item.date === selectedDate),
    [selectedDate, state.daySummaries],
  );
  const selectedNote = selectedSummary?.note?.note ?? "";

  const monthStats = useMemo(() => {
    let workedSec = 0;
    let daysWorked = 0;
    let leaveDays = 0;
    let missingPrimary = 0;
    for (const item of state.daySummaries) {
      workedSec += item.totalWorkingHoursSec;
      if (item.sessions.length > 0) {
        daysWorked += 1;
        if (!item.primarySession) {
          missingPrimary += 1;
        }
      }
      if (item.isPaidLeave) {
        leaveDays += 1;
      }
    }
    return { workedSec, daysWorked, leaveDays, missingPrimary };
  }, [state.daySummaries]);

  const openNoteModal = () => {
    if (!selectedDate) {
      return;
    }
    onOverlayVisibilityChange?.(true);
    setNoteModalVisible(true);
  };

  const handleNoteConfirm = async (note: string) => {
    if (!selectedDate) {
      return;
    }
    await actions.handleSaveDayNote(selectedDate, note);
    setNoteModalVisible(false);
    onOverlayVisibilityChange?.(false);
  };

  const inlineLegend = [
    { key: "worked", label: "Worked", color: tokens.colors.brand, hollow: false },
    { key: "leave", label: "Leave", color: tokens.colors.accentAmber, hollow: false },
    { key: "half", label: "Half day", color: tokens.colors.accentAmber, hollow: true },
    { key: "note", label: "Note", color: tokens.colors.accentBlue, hollow: false },
  ];

  const allSymbols = [
    { name: "Worked day", detail: "Logged primary shift hours", code: "TM / +OT", dot: tokens.colors.brand },
    { name: "Active session", detail: "Shift currently running", code: "Live", dot: tokens.colors.brand },
    { name: "Casual leave", detail: "Counts against annual casual quota", code: "CL", dot: tokens.colors.accentAmber },
    { name: "Sick leave", detail: "Counts against annual sick quota", code: "SL", dot: tokens.colors.accentAmber },
    { name: "Half day", detail: "Morning or afternoon off (0.5 day)", code: "HD", dot: tokens.colors.accentAmber },
    { name: "Paid leave", detail: "Standard paid leave or holiday", code: "PL", dot: tokens.colors.accentBlue },
    { name: "Loss of pay", detail: "Unpaid leave day", code: "LOP", dot: tokens.colors.danger },
    { name: "Day note", detail: "Saved note attached to date", code: "Note", dot: tokens.colors.accentBlue },
    { name: "Primary missing", detail: "Multiple sessions need one primary", code: "!", dot: tokens.colors.danger },
  ];

  const dayTypeButtonLabel = selectedSummary?.isPaidLeave ? "Change day type" : "Day type";

  return (
    <View style={{ gap: tokens.spacing.md }}>
      <CalendarGrid
        monthKey={state.monthKey}
        summaries={state.daySummaries}
        selectedDate={selectedDate}
        onSelect={(date) => onSelectDate(date)}
      />

      {/* Month summary strip */}
      <View style={{ gap: tokens.spacing.xs }}>
        <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
          {formatHoursMinutes(monthStats.workedSec)} worked · {monthStats.daysWorked}{" "}
          {monthStats.daysWorked === 1 ? "day" : "days"} · {monthStats.leaveDays}{" "}
          {monthStats.leaveDays === 1 ? "leave day" : "leave days"}
        </Text>
        {monthStats.missingPrimary > 0 ? (
          <Text style={[tokens.typography.secondary, { color: tokens.colors.danger }]}>
            {monthStats.missingPrimary} {monthStats.missingPrimary === 1 ? "day needs" : "days need"} a primary session.
          </Text>
        ) : null}
      </View>

      {/* Compact legend (4 items) + More symbols */}
      <View style={styles.legendRow}>
        <View style={[styles.legendItems, { gap: tokens.spacing.md }]}>
          {inlineLegend.map((item) => (
            <View key={item.key} style={[styles.legendItem, { gap: tokens.spacing.xs }]}>
              <View
                style={{
                  width: tokens.sizes.dot,
                  height: tokens.sizes.dot,
                  borderRadius: tokens.radius.pill,
                  backgroundColor: item.hollow ? "transparent" : item.color,
                  borderWidth: item.hollow ? 1.5 : 0,
                  borderColor: item.hollow ? item.color : "transparent",
                }}
              />
              <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>
                {item.label}
              </Text>
            </View>
          ))}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="More calendar symbols"
          onPress={() => {
            onOverlayVisibilityChange?.(true);
            setSymbolsSheetVisible(true);
          }}
          style={({ pressed }) => [
            styles.moreSymbolsBtn,
            {
              minHeight: tokens.sizes.touchMin,
              opacity: pressed ? 0.65 : 1,
            },
          ]}
        >
          <Text style={[tokens.typography.secondaryStrong, { color: tokens.colors.brand }]}>
            More symbols
          </Text>
        </Pressable>
      </View>

      {/* Selected day detail panel */}
      {selectedDate ? (
        <View
          style={[
            styles.dayCard,
            {
              backgroundColor: tokens.colors.surface,
              borderColor: tokens.colors.line,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          <View style={[styles.dayCardHeader, { padding: tokens.spacing.lg, gap: tokens.spacing.sm }]}>
            <View style={styles.dayHeaderTop}>
              <Text style={[tokens.typography.heading, { color: tokens.colors.ink, flex: 1 }]}>
                {formatDateLabel(selectedDate)}
              </Text>
              <View style={[styles.dayHeaderTags, { gap: tokens.spacing.xs }]}>
                {selectedSummary?.isPaidLeave ? (
                  <Tag
                    label={getLeaveTypeLabel(selectedSummary.paidLeaveType ?? "paid")}
                    tone={getLeaveTypeTone(selectedSummary.paidLeaveType ?? "paid")}
                  />
                ) : null}
                {selectedSummary && selectedSummary.sessions.length > 0 && !selectedSummary.primarySession ? (
                  <Tag label="Needs primary" tone="danger" dot />
                ) : null}
              </View>
            </View>

            <View style={[styles.actionRow, { gap: tokens.spacing.sm }]}>
              <Button
                size="compact"
                variant="secondary"
                icon="plus"
                label="Add session"
                flex
                onPress={() => onCreateSession(selectedDate)}
              />
              <Button
                size="compact"
                variant="secondary"
                icon="calendar-month-outline"
                label={dayTypeButtonLabel}
                flex
                onPress={() => onAssignDayType(selectedDate)}
              />
            </View>
          </View>

          <View style={[styles.divider, { backgroundColor: tokens.colors.line }]} />

          <ListRow
            title={selectedNote.trim() ? selectedNote : "Add day note"}
            subtitle={selectedNote.trim() ? "Day note" : "Tap to add context for this date"}
            leadingIcon="bookmark-outline"
            chevron
            onPress={openNoteModal}
            showDivider={Boolean(selectedSummary?.sessions.length)}
            dividerInset={tokens.spacing.lg}
          />

          {!selectedSummary || selectedSummary.sessions.length === 0 ? (
            !selectedSummary?.isPaidLeave ? (
              <EmptyState
                compact
                icon="clock-outline"
                heading="No sessions logged"
                body="Add a manual entry or mark this date as leave."
                actionLabel="Add session"
                onAction={() => onCreateSession(selectedDate)}
              />
            ) : null
          ) : (
            selectedSummary.sessions.map((session, index) => (
              <SessionCard
                key={session.id}
                session={session}
                showDivider={index < selectedSummary.sessions.length - 1}
                onEdit={() => onEditSession(session.id)}
                onDelete={() => onDeleteSession(session.id)}
                onSetPrimary={
                  session.is_primary
                    ? undefined
                    : () => void actions.handleSetPrimarySession(selectedSummary.date, session.id)
                }
              />
            ))
          )}
        </View>
      ) : null}

      <BottomSheet
        visible={symbolsSheetVisible}
        onClose={() => {
          setSymbolsSheetVisible(false);
          onOverlayVisibilityChange?.(false);
        }}
      >
        <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>
          Calendar symbols
        </Text>
        <ScrollView showsVerticalScrollIndicator={false} style={styles.symbolsScroll}>
          {allSymbols.map((item, index) => (
            <ListRow
              key={item.name}
              title={item.name}
              subtitle={item.detail}
              leadingDotColor={item.dot}
              trailingSubtext={item.code}
              showDivider={index < allSymbols.length - 1}
              dividerInset={tokens.spacing.lg}
              rowPaddingHorizontal={0}
            />
          ))}
        </ScrollView>
      </BottomSheet>

      <DayNoteModal
        visible={noteModalVisible}
        date={selectedDate}
        initialValue={selectedNote}
        onCancel={() => {
          setNoteModalVisible(false);
          onOverlayVisibilityChange?.(false);
        }}
        onConfirm={(value) => void handleNoteConfirm(value)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  legendItems: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    flexShrink: 1,
    maxWidth: "100%",
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  moreSymbolsBtn: {
    justifyContent: "center",
  },
  dayCard: {
    borderWidth: 1,
    overflow: "hidden",
  },
  dayCardHeader: {
    width: "100%",
  },
  dayHeaderTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
  },
  dayHeaderTags: {
    flexDirection: "row",
    alignItems: "center",
  },
  actionRow: {
    flexDirection: "row",
  },
  divider: {
    height: 1,
  },
  symbolsScroll: {
    maxHeight: 380,
  },
});
