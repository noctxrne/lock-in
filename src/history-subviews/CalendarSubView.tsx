import { useCallback, useMemo, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { CalendarGrid } from "@/components/CalendarGrid";
import { PunchButton } from "@/components/PunchButton";
import { SessionCard } from "@/components/SessionCard";
import { useAppContext } from "@/context/AppContext";
import { DayNoteModal } from "@/modals/DayNoteModal";
import { useThemeTokens } from "@/theme";
import { getLeaveTypeColor, getLeaveTypeLabel, isHalfDayLeaveType } from "@/utils/leaveUtils";

const notesIcon = require("../../assets/calendar-icons/notes.png");
const noteMarkerIcon = require("../../assets/calendar-icons/bookmark.png");
const sessionNonPrimaryIcon = require("../../assets/calendar-icons/session-nonprimary.png");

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
  const tokens = useThemeTokens(state.settings.darkMode);
  const [noteModalVisible, setNoteModalVisible] = useState(false);
  const selectedSummary = useMemo(
    () => state.daySummaries.find((item) => item.date === selectedDate),
    [selectedDate, state.daySummaries],
  );
  const handleSetPrimary = useCallback(
    (date: string, sessionId: number) => {
      void actions.handleSetPrimarySession(date, sessionId);
    },
    [actions],
  );
  const selectedNote = selectedSummary?.note?.note ?? "";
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

  const dayTypeButtonLabel = selectedSummary?.isPaidLeave || selectedSummary?.isWorkFromHome ? "Change Day Type" : "Assign Day Type";

  return (
    <View style={styles.container}>
      <View style={styles.monthCardWrap}>
        <CalendarGrid
          monthKey={state.monthKey}
          summaries={state.daySummaries}
          selectedDate={selectedDate}
          onSelect={onSelectDate}
        />
      </View>
      <View style={styles.lowerContent}>
        {selectedDate ? (
          <View
            style={[styles.noteStrip, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}
          >
            <View style={styles.noteStripHeader}>
              <View style={styles.noteStripTitleWrap}>
                <Text style={[styles.noteStripSubtitle, { color: tokens.colors.text.secondary }]}>
                  {selectedNote.trim() ? "Saved note for this day" : "No note saved for this day yet"}
                </Text>
              </View>
              <Pressable
                onPress={openNoteModal}
                style={[
                  styles.calendarNoteAction,
                  {
                    backgroundColor: tokens.colors.background.tertiary,
                    borderColor: tokens.colors.border,
                  },
                ]}
              >
                <Image source={notesIcon} style={styles.noteIcon} resizeMode="contain" />
                <Text style={[styles.calendarNoteLabel, { color: tokens.colors.text.primary }]}>
                  {selectedNote.trim() ? "View Note" : "Add Note"}
                </Text>
              </Pressable>
            </View>
            {selectedNote.trim() ? (
              <Text style={[styles.noteStripText, { color: tokens.colors.text.primary }]} numberOfLines={3}>
                {selectedNote}
              </Text>
            ) : null}
          </View>
        ) : null}
        {selectedDate && !selectedSummary ? (
          <View style={styles.dayPanel}>
            <View style={styles.actionRow}>
              <PunchButton size="compact" label="Add Session" onPress={() => onCreateSession(selectedDate)} />
              <PunchButton size="compact" label="Assign Day Type" variant="secondary" onPress={() => onAssignDayType(selectedDate)} />
            </View>
          </View>
        ) : null}
        {selectedSummary ? (
          <View style={styles.dayPanel}>
            {selectedSummary.sessions.length > 0 && !selectedSummary.primarySession ? (
              <View style={[styles.warningCard, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.danger }]}>
                <Text style={[styles.warningTitle, { color: tokens.colors.danger }]}>No Primary</Text>
                <Text style={[styles.warningText, { color: tokens.colors.text.secondary }]}>
                  Pick the main session for this day so work hours, credit, and shortage stay correct.
                </Text>
              </View>
            ) : null}
            {selectedSummary.isPaidLeave && isHalfDayLeaveType(selectedSummary.paidLeaveType) && selectedSummary.sessions.length === 0 ? (
              <View style={[styles.warningCard, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.warning }]}>
                <Text style={[styles.warningTitle, { color: tokens.colors.warning }]}>Half Day Needs Session</Text>
                <Text style={[styles.warningText, { color: tokens.colors.text.secondary }]}>
                  No session is logged for this half day yet, so it is excluded from report summaries until logged.
                </Text>
              </View>
            ) : null}
            <View style={styles.actionRow}>
              <PunchButton size="compact" label="Add Session" onPress={() => onCreateSession(selectedSummary.date)} />
              <PunchButton
                size="compact"
                label={dayTypeButtonLabel}
                variant="secondary"
                onPress={() => onAssignDayType(selectedSummary.date)}
              />
            </View>
            {selectedSummary.isPaidLeave ? (
              <Text style={{ color: getLeaveTypeColor(selectedSummary.paidLeaveType ?? "paid") }}>
                This date is marked as {getLeaveTypeLabel(selectedSummary.paidLeaveType ?? "paid").toLowerCase()}.
              </Text>
            ) : null}
            {selectedSummary.isWorkFromHome ? <Text style={{ color: tokens.colors.mutedTeal }}>This date is marked as work from home.</Text> : null}
            {selectedSummary.sessions.map((session) => (
              <SessionCard
                key={session.id}
                session={session}
                onEdit={onEditSession}
                onDelete={onDeleteSession}
                onSetPrimary={handleSetPrimary}
              />
            ))}
          </View>
        ) : null}
        <View
          style={[
            styles.legendCard,
            {
              backgroundColor: tokens.colors.background.secondary,
              borderColor: "rgba(255,255,255,0.65)",
            },
          ]}
        >
          <Text style={[styles.legendTitle, { color: tokens.colors.text.secondary }]}>Legend</Text>
          <View style={styles.legendGrid}>
            <View style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: tokens.colors.success }]} />
              <View>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.text.primary }]}>Target Met</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.text.secondary }]}>day completed</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: tokens.colors.accent }]} />
              <View>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.text.primary }]}>Credit</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.text.secondary }]}>overtime earned</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: tokens.colors.warning }]} />
              <View>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.text.primary }]}>Shortfall</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.text.secondary }]}>hours missing</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: getLeaveTypeColor("casual") }]} />
              <View>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.text.primary }]}>Casual Leave</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.text.secondary }]}>uses 1 casual leave</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: getLeaveTypeColor("sick") }]} />
              <View>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.text.primary }]}>Sick Leave</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.text.secondary }]}>uses 1 sick leave</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendHalfDayBox, { borderColor: "#39FF14" }]} />
              <View>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.text.primary }]}>Half Day</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.text.secondary }]}>0.5 CL/SL + dotted ring</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendPendingBox, { borderColor: tokens.colors.warning }]}>
                <Text style={[styles.legendPendingChip, { color: tokens.colors.warning }]}>HD!</Text>
              </View>
              <View>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.text.primary }]}>Half Day (No Log)</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.text.secondary }]}>needs session log</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: getLeaveTypeColor("paid") }]} />
              <View>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.text.primary }]}>Normal Paid Leave</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.text.secondary }]}>holiday leave</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: getLeaveTypeColor("lop") }]} />
              <View>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.text.primary }]}>Loss of Pay</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.text.secondary }]}>leave without pay</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: tokens.colors.mutedTeal }]} />
              <View>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.text.primary }]}>WFH</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.text.secondary }]}>credited full day</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={styles.legendNatureWrap}>
                <Image source={noteMarkerIcon} style={styles.legendNatureIcon} resizeMode="contain" />
              </View>
              <View>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.text.primary }]}>Note</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.text.secondary }]}>saved on that day</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={styles.legendNatureWrap}>
                <Image source={sessionNonPrimaryIcon} style={styles.legendNatureIcon} resizeMode="contain" />
              </View>
              <View>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.text.primary }]}>No Primary</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.text.secondary }]}>review the day</Text>
              </View>
            </View>
          </View>
        </View>
      </View>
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
  container: {
    gap: 6,
  },
  monthCardWrap: {
    paddingHorizontal: 2,
  },
  lowerContent: {
    paddingHorizontal: 2,
    gap: 8,
  },

  /* -------- DAY PANEL -------- */
  dayPanel: {
    gap: 7,
  },
  warningCard: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 3,
  },
  warningTitle: {
    fontSize: 13,
    fontWeight: "700",
  },
  warningText: {
    fontSize: 12,
    lineHeight: 16,
  },

  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },

  /* -------- NOTE STRIP -------- */
  noteStrip: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 10,
    marginTop: 0,
    gap: 4,
  },

  noteStripHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  noteStripTitleWrap: {
    flex: 1,
  },

  noteStripSubtitle: {
    fontSize: 11.5,
  },

  noteStripText: {
    fontSize: 12.5,
    lineHeight: 17,
  },

  calendarNoteAction: {
    height: 32,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },

  calendarNoteLabel: {
    fontSize: 11.5,
    fontWeight: "600",
  },

  noteIcon: {
    width: 14,
    height: 14,
  },

  /* -------- LEGEND -------- */
  legendCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: "dashed",
    paddingHorizontal: 11,
    paddingVertical: 10,
    gap: 7,
  },

  legendTitle: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },

  legendGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 7,
    columnGap: 7,
  },

  legendItem: {
    width: "48%",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 5,
  },

  legendItemTitle: {
    fontSize: 11.5,
    fontWeight: "600",
    lineHeight: 14,
  },

  legendItemSubtitle: {
    fontSize: 9.5,
    lineHeight: 11.5,
  },

  legendBar: {
    width: 18,
    height: 3,
    borderRadius: 999,
  },

  legendPendingBox: {
    width: 24,
    height: 16,
    borderRadius: 5,
    borderWidth: 1,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
  },

  legendHalfDayBox: {
    width: 24,
    height: 16,
    borderRadius: 5,
    borderWidth: 1.5,
    borderStyle: "dotted",
  },

  legendPendingChip: {
    fontSize: 8.5,
    fontWeight: "700",
    lineHeight: 10,
  },

  legendNatureWrap: {
    width: 14,
    alignItems: "center",
  },

  legendNatureIcon: {
    width: 10,
    height: 10,
  },
});
