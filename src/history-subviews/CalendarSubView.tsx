import { useMemo, useState } from "react";
import { Feather } from "@expo/vector-icons";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { CalendarGrid } from "@/components/CalendarGrid";
import { PunchButton } from "@/components/PunchButton";
import { SessionCard } from "@/components/SessionCard";
import { useAppContext } from "@/context/AppContext";
import { DayNoteModal } from "@/modals/DayNoteModal";
import { useThemeTokens } from "@/theme";
import { getLeaveTypeColor, getLeaveTypeLabel } from "@/utils/leaveUtils";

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
  const darkMode = state.settings.darkMode;
  const [noteModalVisible, setNoteModalVisible] = useState(false);
  const selectedSummary = useMemo(
    () => state.daySummaries.find((item) => item.date === selectedDate),
    [selectedDate, state.daySummaries],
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

  const dayTypeButtonLabel = selectedSummary?.isPaidLeave ? "Change Day Type" : "Day Type";
  const cardBg = darkMode ? tokens.colors.surfaceLow : tokens.colors.surfaceLowest;

  return (
    <View style={styles.container}>
      <CalendarGrid
        monthKey={state.monthKey}
        summaries={state.daySummaries}
        selectedDate={selectedDate}
        onSelect={(date) => onSelectDate(date)}
      />

      <View style={styles.lowerContent}>
        {selectedDate ? (
          <View
            style={[
              styles.noteStrip,
              {
                backgroundColor: cardBg,
                borderColor: tokens.colors.outlineVariant,
                borderRadius: tokens.radius.card,
              },
            ]}
          >
            <View style={styles.noteStripLeft}>
              <Feather
                name="bookmark"
                size={16}
                color={tokens.colors.primary}
                style={styles.noteStripIcon}
              />
              <Text
                style={[
                  tokens.typography.bodySm,
                  {
                    color: selectedNote.trim()
                      ? tokens.colors.onSurfaceVariant
                      : tokens.colors.outline,
                    flex: 1,
                  },
                ]}
                numberOfLines={3}
              >
                {selectedNote.trim() ? selectedNote : "No note for this date"}
              </Text>
            </View>
            <Pressable
              onPress={openNoteModal}
              style={[
                styles.noteActionButton,
                {
                  backgroundColor: darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow,
                  borderColor: tokens.colors.outlineVariant,
                  borderRadius: tokens.radius.sm,
                },
              ]}
            >
              <Text style={[tokens.typography.badge, { color: tokens.colors.onSurface }]}>
                {selectedNote.trim() ? "Edit Note" : "Add Note"}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {selectedDate && !selectedSummary ? (
          <View style={styles.actionRow}>
            <PunchButton size="compact" icon="plus" label="Add Session" onPress={() => onCreateSession(selectedDate)} />
            <PunchButton
              size="compact"
              icon="calendar"
              label="Day Type"
              variant="secondary"
              onPress={() => onAssignDayType(selectedDate)}
            />
          </View>
        ) : null}

        {selectedSummary ? (
          <View style={styles.dayPanel}>
            {selectedSummary.sessions.length > 0 && !selectedSummary.primarySession ? (
              <View
                style={[
                  styles.warningCard,
                  {
                    backgroundColor: tokens.colors.errorContainer,
                    borderColor: tokens.colors.danger,
                    borderRadius: tokens.radius.card,
                  },
                ]}
              >
                <Text style={[tokens.typography.badge, { color: tokens.colors.onErrorContainer, fontSize: 13 }]}>
                  Primary session missing
                </Text>
                <Text style={[tokens.typography.bodySm, { color: tokens.colors.onErrorContainer }]}>
                  Select one session as primary so totals and balance remain accurate.
                </Text>
              </View>
            ) : null}

            <View style={styles.actionRow}>
              <PunchButton
                size="compact"
                icon="plus"
                label="Add Session"
                onPress={() => onCreateSession(selectedSummary.date)}
              />
              <PunchButton
                size="compact"
                icon="calendar"
                label={dayTypeButtonLabel}
                variant="secondary"
                onPress={() => onAssignDayType(selectedSummary.date)}
              />
            </View>

            {selectedSummary.isPaidLeave ? (
              <View
                style={[
                  styles.leaveStatusBanner,
                  {
                    backgroundColor: tokens.colors.leaveContainer,
                    borderRadius: tokens.radius.sm,
                  },
                ]}
              >
                <Text style={[tokens.typography.bodySm, { color: tokens.colors.onLeaveContainer, fontWeight: "600" }]}>
                  {getLeaveTypeLabel(selectedSummary.paidLeaveType ?? "paid")}
                </Text>
              </View>
            ) : null}

            {selectedSummary.sessions.map((session) => (
              <SessionCard
                key={session.id}
                session={session}
                onEdit={() => onEditSession(session.id)}
                onDelete={() => onDeleteSession(session.id)}
                onSetPrimary={
                  session.is_primary
                    ? undefined
                    : () => void actions.handleSetPrimarySession(selectedSummary.date, session.id)
                }
              />
            ))}
          </View>
        ) : null}

        <View style={[styles.legendSection, { borderTopColor: tokens.colors.outlineVariant }]}>
          <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>Legend</Text>
          <View style={styles.legendGrid}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: tokens.colors.success }]} />
              <Text style={[styles.legendLabel, { color: tokens.colors.onSurfaceVariant }]}>TM / +OT</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: tokens.colors.accent }]} />
              <Text style={[styles.legendLabel, { color: tokens.colors.onSurfaceVariant }]}>Live</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: tokens.colors.warning }]} />
              <Text style={[styles.legendLabel, { color: tokens.colors.onSurfaceVariant }]}>Shortfall (-SF)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: getLeaveTypeColor("casual") }]} />
              <Text style={[styles.legendLabel, { color: tokens.colors.onSurfaceVariant }]}>Casual (CL)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: getLeaveTypeColor("sick") }]} />
              <Text style={[styles.legendLabel, { color: tokens.colors.onSurfaceVariant }]}>Sick (SL)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: getLeaveTypeColor("half_day") }]} />
              <Text style={[styles.legendLabel, { color: tokens.colors.onSurfaceVariant }]}>Half Day (HD)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: getLeaveTypeColor("paid") }]} />
              <Text style={[styles.legendLabel, { color: tokens.colors.onSurfaceVariant }]}>Paid Leave (PL)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: getLeaveTypeColor("lop") }]} />
              <Text style={[styles.legendLabel, { color: tokens.colors.onSurfaceVariant }]}>Loss of Pay (LOP)</Text>
            </View>
            <View style={styles.legendItem}>
              <Image source={noteMarkerIcon} style={styles.legendIcon} resizeMode="contain" />
              <Text style={[styles.legendLabel, { color: tokens.colors.onSurfaceVariant }]}>Note</Text>
            </View>
            <View style={styles.legendItem}>
              <Image source={sessionNonPrimaryIcon} style={styles.legendIcon} resizeMode="contain" />
              <Text style={[styles.legendLabel, { color: tokens.colors.onSurfaceVariant }]}>No Primary</Text>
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
    gap: 12,
  },
  lowerContent: {
    gap: 12,
  },
  dayPanel: {
    gap: 10,
  },
  warningCard: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 3,
  },
  leaveStatusBanner: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
  },
  noteStrip: {
    borderWidth: 1,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  noteStripLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  noteStripIcon: {
    marginTop: 1,
  },
  noteActionButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
  },
  legendSection: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 8,
  },
  legendGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 6,
    columnGap: 14,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  legendIcon: {
    width: 10,
    height: 10,
  },
  legendLabel: {
    fontSize: 11.5,
    fontWeight: "500",
  },
});
