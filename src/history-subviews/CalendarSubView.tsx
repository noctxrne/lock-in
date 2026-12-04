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
                size={17}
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
                {selectedNote.trim() ? selectedNote : "No note saved for this day yet"}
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
                {selectedNote.trim() ? "View Note" : "Add Note"}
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
                  No Primary
                </Text>
                <Text style={[tokens.typography.bodySm, { color: tokens.colors.onErrorContainer }]}>
                  Pick the main session for this day so work hours, credit, and shortage stay correct.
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
                  Marked as {getLeaveTypeLabel(selectedSummary.paidLeaveType ?? "paid").toLowerCase()}.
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

        <View
          style={[
            styles.legendCard,
            {
              backgroundColor: cardBg,
              borderColor: tokens.colors.outlineVariant,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          <Text style={[tokens.typography.badge, styles.legendTitle, { color: tokens.colors.outline }]}>
            Legend
          </Text>
          <View style={styles.legendGrid}>
            <View style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: tokens.colors.success }]} />
              <View style={styles.legendCopy}>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.onSurface }]}>Target Met / +OT</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.onSurfaceVariant }]}>completed or overtime</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: tokens.colors.accent }]} />
              <View style={styles.legendCopy}>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.onSurface }]}>Live</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.onSurfaceVariant }]}>active session</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: tokens.colors.warning }]} />
              <View style={styles.legendCopy}>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.onSurface }]}>Shortfall (-SF)</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.onSurfaceVariant }]}>hours missing</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: getLeaveTypeColor("casual") }]} />
              <View style={styles.legendCopy}>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.onSurface }]}>Casual Leave</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.onSurfaceVariant }]}>1 casual leave</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: getLeaveTypeColor("sick") }]} />
              <View style={styles.legendCopy}>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.onSurface }]}>Sick Leave</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.onSurfaceVariant }]}>1 sick leave</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: getLeaveTypeColor("half_day") }]} />
              <View style={styles.legendCopy}>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.onSurface }]}>Half Day</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.onSurfaceVariant }]}>half required hours</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: getLeaveTypeColor("paid") }]} />
              <View style={styles.legendCopy}>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.onSurface }]}>Paid Leave</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.onSurfaceVariant }]}>holiday leave</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendBar, { backgroundColor: getLeaveTypeColor("lop") }]} />
              <View style={styles.legendCopy}>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.onSurface }]}>Loss of Pay</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.onSurfaceVariant }]}>leave without pay</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={styles.legendNatureWrap}>
                <Image source={noteMarkerIcon} style={styles.legendNatureIcon} resizeMode="contain" />
              </View>
              <View style={styles.legendCopy}>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.onSurface }]}>Note</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.onSurfaceVariant }]}>saved on that day</Text>
              </View>
            </View>
            <View style={styles.legendItem}>
              <View style={styles.legendNatureWrap}>
                <Image source={sessionNonPrimaryIcon} style={styles.legendNatureIcon} resizeMode="contain" />
              </View>
              <View style={styles.legendCopy}>
                <Text style={[styles.legendItemTitle, { color: tokens.colors.onSurface }]}>No Primary</Text>
                <Text style={[styles.legendItemSubtitle, { color: tokens.colors.onSurfaceVariant }]}>review the day</Text>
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
  legendCard: {
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  legendTitle: {
    textTransform: "uppercase",
    letterSpacing: 0.7,
  },
  legendGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 8,
    columnGap: 8,
  },
  legendItem: {
    width: "48%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  legendCopy: {
    flex: 1,
  },
  legendItemTitle: {
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 15,
  },
  legendItemSubtitle: {
    fontSize: 10,
    lineHeight: 13,
  },
  legendBar: {
    width: 14,
    height: 4,
    borderRadius: 999,
  },
  legendNatureWrap: {
    width: 14,
    alignItems: "center",
  },
  legendNatureIcon: {
    width: 11,
    height: 11,
  },
});
