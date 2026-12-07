import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Screen } from "@/components/Screen";
import { PunchButton } from "@/components/PunchButton";
import { useAppContext } from "@/context/AppContext";
import { useAppActive } from "@/hooks/useAppActive";
import { useSessionStats } from "@/hooks/useSessionStats";
import { useThemeTokens } from "@/theme";
import { isHalfDayLeaveType } from "@/utils/leaveUtils";
import { formatClock, formatDuration, formatFullDate, formatTime, parseLocalDateTime } from "@/utils/formatters";

export function PunchScreen() {
  const { state, actions } = useAppContext();
  const isAppActive = useAppActive();
  const tokens = useThemeTokens(state.settings.darkMode);
  const [now, setNow] = useState(() => new Date());
  const {
    active,
    breakCount,
    breakDurationSec,
    breakRemainingSec,
    isOnBreak,
    lateArrivalSec,
    requiredPunchOutIso,
  } = useSessionStats(now);
  const [showRequiredPunchOut, setShowRequiredPunchOut] = useState(false);
  const isHalfDay = isHalfDayLeaveType(state.activeLeaveType);
  const breakAllowanceSec = isHalfDay
    ? (state.settings.breakAllowanceMinutes * 60) / 2
    : state.settings.breakAllowanceMinutes * 60;

  useEffect(() => {
    if (!isAppActive) {
      return;
    }
    const current = new Date();
    setNow(current);

    if (active) {
      const interval = setInterval(() => setNow(new Date()), 1000);
      return () => clearInterval(interval);
    }

    let minuteInterval: ReturnType<typeof setInterval> | null = null;
    const msToNextMinute = 60000 - (current.getSeconds() * 1000 + current.getMilliseconds());
    const alignmentTimeout = setTimeout(() => {
      setNow(new Date());
      minuteInterval = setInterval(() => setNow(new Date()), 60000);
    }, Math.max(50, msToNextMinute));

    return () => {
      clearTimeout(alignmentTimeout);
      if (minuteInterval) {
        clearInterval(minuteInterval);
      }
    };
  }, [active, isAppActive]);

  const elapsedSec = active?.punch_in
    ? Math.floor((now.getTime() - parseLocalDateTime(active.punch_in).getTime()) / 1000)
    : 0;
  const lateSegmentSec = Math.min(lateArrivalSec, breakAllowanceSec);
  const breakSegmentSec = Math.min(breakDurationSec, Math.max(0, breakAllowanceSec - lateSegmentSec));
  const remainingSegmentSec = Math.max(0, breakAllowanceSec - lateSegmentSec - breakSegmentSec);
  const exceededBreakSec = Math.max(0, lateArrivalSec + breakDurationSec - breakAllowanceSec);

  const confirmPunchOut = () => {
    Alert.alert(
      "Punch out?",
      "This will close the current session.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Punch Out",
          style: "destructive",
          onPress: () => void actions.handlePunchOut(),
        },
      ],
    );
  };

  return (
    <Screen scroll={false} contentStyle={styles.screenContent}>
      <View style={styles.center}>
        <Text style={[styles.clock, { color: tokens.colors.text.primary }]}>{formatClock(now)}</Text>
        <Text style={{ color: tokens.colors.text.secondary }}>{formatFullDate(now)}</Text>
      </View>
      <View style={[styles.timerCard, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}>
        <Text style={[styles.timer, { color: tokens.colors.text.primary }]}>{formatDuration(elapsedSec)}</Text>
        {active?.punch_in ? <Text style={{ color: tokens.colors.text.secondary }}>Punched in at {formatTime(active.punch_in)}</Text> : null}
        {active ? (
          <>
            {requiredPunchOutIso ? (
              <Pressable onPress={() => setShowRequiredPunchOut((current) => !current)} style={styles.inlineToggle}>
                <Text style={{ color: tokens.colors.accent, fontWeight: "600" }}>
                  {showRequiredPunchOut ? "Hide required punch-out" : "Show required punch-out"}
                </Text>
              </Pressable>
            ) : null}
            {requiredPunchOutIso && showRequiredPunchOut ? (
              <Text style={{ color: tokens.colors.text.primary }}>Required punch-out: {formatTime(requiredPunchOutIso)}</Text>
            ) : null}
            <Text style={{ color: tokens.colors.text.secondary }}>Breaks taken: {breakCount}</Text>
          </>
        ) : (
          <Text style={{ color: tokens.colors.text.secondary }}>No active session</Text>
        )}
      </View>
      {active ? (
        <View style={[styles.breakCard, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}>
          <View style={styles.breakHeader}>
            <Text style={[styles.breakTitle, { color: tokens.colors.text.primary }]}>Break Buffer Left</Text>
            <Text style={{ color: tokens.colors.text.secondary }}>
              {isOnBreak ? "Timer is running while you are on break" : "Available break time for this session"}
            </Text>
          </View>
          <View style={styles.breakVisualRow}>
            <View style={[styles.progressTrack, { backgroundColor: tokens.colors.background.tertiary, borderColor: tokens.colors.border }]}>
              {lateSegmentSec > 0 ? (
                <View
                  style={[
                    styles.progressSegment,
                    {
                      backgroundColor: tokens.colors.warning,
                      width: `${(lateSegmentSec / breakAllowanceSec) * 100}%`,
                    },
                  ]}
                />
              ) : null}
              {breakSegmentSec > 0 ? (
                <View
                  style={[
                    styles.progressSegment,
                    {
                      backgroundColor: tokens.colors.accent,
                      width: `${(breakSegmentSec / breakAllowanceSec) * 100}%`,
                    },
                  ]}
                />
              ) : null}
              {remainingSegmentSec > 0 ? (
                <View
                  style={[
                    styles.progressSegment,
                    {
                      backgroundColor: tokens.colors.success,
                      width: `${(remainingSegmentSec / breakAllowanceSec) * 100}%`,
                    },
                  ]}
                />
              ) : null}
            </View>
            <Text style={[styles.breakRemainingText, { color: isOnBreak ? tokens.colors.warning : tokens.colors.text.primary }]}>
              {formatDuration(breakRemainingSec)}
            </Text>
            {exceededBreakSec > 0 ? (
              <Text style={[styles.exceededText, { color: tokens.colors.danger }]}>
                Exceeded by {formatDuration(exceededBreakSec)}
              </Text>
            ) : null}
            <View style={styles.breakLegend}>
              <View style={styles.breakLegendItem}>
                <View style={[styles.legendDot, { backgroundColor: tokens.colors.warning }]} />
                <Text style={{ color: tokens.colors.text.secondary }}>Late {formatDuration(lateArrivalSec)}</Text>
              </View>
              <View style={styles.breakLegendItem}>
                <View style={[styles.legendDot, { backgroundColor: tokens.colors.accent }]} />
                <Text style={{ color: tokens.colors.text.secondary }}>Break {formatDuration(breakDurationSec)}</Text>
              </View>
              <View style={styles.breakLegendItem}>
                <View style={[styles.legendDot, { backgroundColor: tokens.colors.success }]} />
                <Text style={{ color: tokens.colors.text.secondary }}>Left {formatDuration(breakRemainingSec)}</Text>
              </View>
            </View>
            <ScrollView style={styles.breakListScroll} contentContainerStyle={styles.breakList}>
              {active.breaks.map((item, index) => (
                <View
                  key={`${item.id}-${index}`}
                  style={[styles.breakRow, { backgroundColor: tokens.colors.background.tertiary, borderColor: tokens.colors.border }]}
                >
                  <Text style={[styles.breakRowLabel, { color: tokens.colors.text.primary }]}>Break {index + 1}</Text>
                  <Text style={[styles.breakRowTime, { color: tokens.colors.text.secondary }]}>
                    {formatTime(item.break_in)} - {formatTime(item.break_out)}
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      ) : null}
      {!active ? (
        <View style={styles.singleActionWrap}>
          <PunchButton label="Punch In" icon="log-in" onPress={() => void actions.handlePunchIn()} />
        </View>
      ) : (
        <View style={styles.actions}>
          <PunchButton
            label={isOnBreak ? "Break Out" : "Break In"}
            icon={isOnBreak ? "play" : "pause"}
            variant="secondary"
            onPress={() => void actions.handleBreakToggle()}
          />
          <PunchButton label="Punch Out" icon="log-out" onPress={confirmPunchOut} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: "center",
    gap: 8,
  },
  screenContent: {
    flex: 1,
    justifyContent: "center",
    paddingBottom: 36,
  },
  clock: {
    fontSize: 52,
    fontWeight: "300",
  },
  timerCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 22,
    gap: 7,
  },
  timer: {
    fontSize: 38,
    fontWeight: "500",
  },
  inlineToggle: {
    alignSelf: "flex-start",
  },
  actions: {
    flexDirection: "row",
    gap: 8,
  },
  singleActionWrap: {
    width: 220,
    alignSelf: "center",
  },
  breakCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  breakHeader: {
    gap: 3,
  },
  breakTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  breakVisualRow: {
    gap: 10,
  },
  progressTrack: {
    height: 14,
    borderRadius: 999,
    borderWidth: 1,
    overflow: "hidden",
    flexDirection: "row",
  },
  progressSegment: {
    height: "100%",
  },
  breakRemainingText: {
    fontSize: 17,
    fontWeight: "700",
    textAlign: "right",
  },
  breakLegend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  exceededText: {
    fontSize: 13,
    fontWeight: "700",
    textAlign: "right",
  },
  breakLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  breakListScroll: {
    maxHeight: 120,
    marginTop: 4,
  },
  breakList: {
    gap: 7,
  },
  breakRow: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 1,
  },
  breakRowLabel: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  breakRowTime: {
    fontSize: 12,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
});
