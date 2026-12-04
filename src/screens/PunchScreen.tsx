import { useEffect, useRef, useState } from "react";
import { Feather } from "@expo/vector-icons";
import { Alert, Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Badge } from "@/components/Badge";
import { PunchButton } from "@/components/PunchButton";
import { Screen } from "@/components/Screen";
import { useAppContext } from "@/context/AppContext";
import { useSessionStats } from "@/hooks/useSessionStats";
import { useThemeTokens } from "@/theme";
import {
  formatClock,
  formatCompactDuration,
  formatDuration,
  formatFullDate,
  formatTime,
  parseLocalDateTime,
} from "@/utils/formatters";

export function PunchScreen() {
  const { state, actions } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const darkMode = state.settings.darkMode;
  const [now, setNow] = useState(new Date());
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
  const [viewportHeight, setViewportHeight] = useState(0);
  const [topBlockHeight, setTopBlockHeight] = useState(0);
  const heroTranslateY = useRef(new Animated.Value(0)).current;
  const activeDetailsOpacity = useRef(new Animated.Value(active ? 1 : 0)).current;
  const hasPositionedRef = useRef(false);

  const isHalfDay =
    state.activeLeaveType === "half_day" ||
    state.activeLeaveType === "half_day_morning" ||
    state.activeLeaveType === "half_day_afternoon";
  const breakAllowanceSec = isHalfDay
    ? (state.settings.breakAllowanceMinutes * 60) / 2
    : state.settings.breakAllowanceMinutes * 60;
  const safeAllowanceSec = Math.max(1, breakAllowanceSec);
  const targetWorkSec = Math.round(
    (isHalfDay ? state.settings.requiredWorkHours / 2 : state.settings.requiredWorkHours) * 3600,
  );

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!viewportHeight || !topBlockHeight) {
      return;
    }

    const centeredOffset = Math.max(0, (viewportHeight - topBlockHeight - 40) / 2);
    const targetY = active ? 0 : centeredOffset;

    if (!hasPositionedRef.current) {
      hasPositionedRef.current = true;
      heroTranslateY.setValue(targetY);
      activeDetailsOpacity.setValue(active ? 1 : 0);
      return;
    }

    Animated.parallel([
      Animated.spring(heroTranslateY, {
        toValue: targetY,
        useNativeDriver: true,
        tension: 65,
        friction: 11,
      }),
      Animated.timing(activeDetailsOpacity, {
        toValue: active ? 1 : 0,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [active, activeDetailsOpacity, heroTranslateY, topBlockHeight, viewportHeight]);

  const elapsedSec = active?.punch_in
    ? Math.max(0, Math.floor((now.getTime() - parseLocalDateTime(active.punch_in).getTime()) / 1000))
    : 0;
  const lateSegmentSec = Math.min(lateArrivalSec, breakAllowanceSec);
  const breakSegmentSec = Math.min(breakDurationSec, Math.max(0, breakAllowanceSec - lateSegmentSec));
  const remainingSegmentSec = Math.max(0, breakAllowanceSec - lateSegmentSec - breakSegmentSec);
  const exceededBreakSec = Math.max(0, lateArrivalSec + breakDurationSec - breakAllowanceSec);

  const confirmPunchOut = () => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      if (window.confirm("Punch out? This will close the current session.")) {
        void actions.handlePunchOut();
      }
      return;
    }

    Alert.alert("Punch out?", "This will close the current session.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Punch Out",
        style: "destructive",
        onPress: () => void actions.handlePunchOut(),
      },
    ]);
  };

  const cardBg = darkMode ? tokens.colors.surfaceLow : tokens.colors.surfaceLowest;

  return (
    <Screen title="Lock-In" scroll={false} contentStyle={styles.screenWrapper}>
      <View
        style={styles.viewport}
        onLayout={(event) => {
          const nextHeight = event.nativeEvent.layout.height;
          if (nextHeight > 0 && nextHeight !== viewportHeight) {
            setViewportHeight(nextHeight);
          }
        }}
      >
        <ScrollView
          contentContainerStyle={styles.screenContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            style={[
              styles.heroGroup,
              {
                transform: [{ translateY: heroTranslateY }],
              },
            ]}
            onLayout={(event) => {
              const nextHeight = event.nativeEvent.layout.height;
              if (nextHeight > 0 && !active) {
                setTopBlockHeight(nextHeight);
              }
            }}
          >
            <View style={styles.heroCenter}>
              <Text style={[tokens.typography.badge, styles.heroDate, { color: tokens.colors.onSurfaceVariant }]}>
                {formatFullDate(now)}
              </Text>
              <Text style={[tokens.typography.heroClock, { color: tokens.colors.onSurface }]}>
                {formatClock(now)}
              </Text>
            </View>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: cardBg,
                  borderColor: active ? tokens.colors.accent : tokens.colors.outlineVariant,
                  borderRadius: tokens.radius.card,
                },
              ]}
            >
              <View style={styles.cardHeader}>
                <Text style={[tokens.typography.sectionHeading, { color: tokens.colors.onSurface }]}>
                  {active ? "Active Session" : "Session Status"}
                </Text>
                {active ? (
                  <Badge
                    label={isOnBreak ? "On Break" : "Live"}
                    tone={isOnBreak ? "warning" : "accent"}
                    dot
                  />
                ) : (
                  <Badge label="Idle" tone="default" />
                )}
              </View>

              <View style={styles.timerRow}>
                <Text style={[tokens.typography.timer, { color: tokens.colors.onSurface }]}>
                  {formatDuration(elapsedSec)}
                </Text>
                <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
                  Target {formatCompactDuration(targetWorkSec)}
                </Text>
              </View>

              {active ? (
                <>
                  <View style={[styles.metaGrid, { borderTopColor: tokens.colors.outlineVariant }]}>
                    <View style={styles.metaCell}>
                      <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>Punched in at</Text>
                      <Text style={[tokens.typography.monoMd, { color: tokens.colors.onSurface }]}>
                        {formatTime(active.punch_in)}
                      </Text>
                    </View>
                    <View style={styles.metaCell}>
                      <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>Breaks taken</Text>
                      <Text style={[tokens.typography.monoMd, { color: tokens.colors.onSurface }]}>
                        {breakCount} ({formatCompactDuration(breakDurationSec)})
                      </Text>
                    </View>
                  </View>

                  {requiredPunchOutIso ? (
                    <View style={styles.requiredOutWrap}>
                      <Pressable
                        onPress={() => setShowRequiredPunchOut((current) => !current)}
                        style={[
                          styles.toggleButton,
                          {
                            backgroundColor: darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow,
                            borderColor: tokens.colors.outlineVariant,
                            borderRadius: tokens.radius.sm,
                          },
                        ]}
                      >
                        <Text style={[tokens.typography.badge, { color: tokens.colors.onSurfaceVariant }]}>
                          {showRequiredPunchOut ? "Hide required punch-out" : "Show required punch-out"}
                        </Text>
                        <Feather
                          name={showRequiredPunchOut ? "chevron-up" : "chevron-down"}
                          size={16}
                          color={tokens.colors.onSurfaceVariant}
                        />
                      </Pressable>

                      {showRequiredPunchOut ? (
                        <View
                          style={[
                            styles.requiredOutReveal,
                            {
                              backgroundColor: tokens.colors.secondaryContainer,
                              borderRadius: tokens.radius.sm,
                            },
                          ]}
                        >
                          <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSecondaryContainer }]}>
                            Required punch-out
                          </Text>
                          <Text style={[tokens.typography.monoMd, { color: tokens.colors.onSecondaryContainer }]}>
                            {formatTime(requiredPunchOutIso)}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                </>
              ) : (
                <View style={[styles.idleFooter, { borderTopColor: tokens.colors.outlineVariant }]}>
                  <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
                    No active session. Tap Punch In when you start work.
                  </Text>
                </View>
              )}
            </View>

            {!active ? (
              <View style={styles.singleActionWrap}>
                <PunchButton label="Punch In" icon="log-in" onPress={() => void actions.handlePunchIn()} />
              </View>
            ) : null}
          </Animated.View>

          {active ? (
            <Animated.View style={[styles.activeSection, { opacity: activeDetailsOpacity }]}>
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: cardBg,
                    borderColor: tokens.colors.outlineVariant,
                    borderRadius: tokens.radius.card,
                  },
                ]}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.breakTitleWrap}>
                    <Text style={[tokens.typography.sectionHeading, { color: tokens.colors.onSurface }]}>
                      Break Buffer
                    </Text>
                    <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
                      {isOnBreak
                        ? "Timer is running while you are on break"
                        : `${Math.round(breakAllowanceSec / 60)}m daily allowance`}
                    </Text>
                  </View>
                  <Text
                    style={[
                      tokens.typography.monoMd,
                      {
                        color:
                          exceededBreakSec > 0
                            ? tokens.colors.danger
                            : isOnBreak
                              ? tokens.colors.warning
                              : tokens.colors.success,
                      },
                    ]}
                  >
                    {exceededBreakSec > 0
                      ? `-${formatCompactDuration(exceededBreakSec)}`
                      : `${formatCompactDuration(breakRemainingSec)} left`}
                  </Text>
                </View>

                <View
                  style={[
                    styles.progressTrack,
                    { backgroundColor: tokens.colors.surfaceHigh },
                  ]}
                >
                  {lateSegmentSec > 0 ? (
                    <View
                      style={[
                        styles.progressSegment,
                        {
                          backgroundColor: tokens.colors.warning,
                          width: `${(lateSegmentSec / safeAllowanceSec) * 100}%`,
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
                          width: `${(breakSegmentSec / safeAllowanceSec) * 100}%`,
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
                          width: `${(remainingSegmentSec / safeAllowanceSec) * 100}%`,
                        },
                      ]}
                    />
                  ) : null}
                </View>

                <View style={styles.legendGrid}>
                  <View
                    style={[
                      styles.legendTile,
                      { backgroundColor: tokens.colors.warningContainer, borderRadius: tokens.radius.sm },
                    ]}
                  >
                    <Text style={[tokens.typography.badge, { color: tokens.colors.onWarningContainer }]}>Late</Text>
                    <Text style={[tokens.typography.monoSm, { color: tokens.colors.onWarningContainer }]}>
                      {formatCompactDuration(lateArrivalSec)}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.legendTile,
                      { backgroundColor: tokens.colors.accentContainer, borderRadius: tokens.radius.sm },
                    ]}
                  >
                    <Text style={[tokens.typography.badge, { color: tokens.colors.onAccentContainer }]}>Break</Text>
                    <Text style={[tokens.typography.monoSm, { color: tokens.colors.onAccentContainer }]}>
                      {formatCompactDuration(breakDurationSec)}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.legendTile,
                      { backgroundColor: tokens.colors.successContainer, borderRadius: tokens.radius.sm },
                    ]}
                  >
                    <Text style={[tokens.typography.badge, { color: tokens.colors.onSuccessContainer }]}>Left</Text>
                    <Text style={[tokens.typography.monoSm, { color: tokens.colors.onSuccessContainer }]}>
                      {formatCompactDuration(breakRemainingSec)}
                    </Text>
                  </View>
                </View>

                {exceededBreakSec > 0 ? (
                  <View
                    style={[
                      styles.exceededBanner,
                      { backgroundColor: tokens.colors.errorContainer, borderRadius: tokens.radius.sm },
                    ]}
                  >
                    <Text style={[tokens.typography.badge, { color: tokens.colors.onErrorContainer }]}>
                      Exceeded break allowance by {formatDuration(exceededBreakSec)}
                    </Text>
                  </View>
                ) : null}

                {active.breaks.length > 0 ? (
                  <View style={[styles.breakListWrap, { borderTopColor: tokens.colors.outlineVariant }]}>
                    {active.breaks.map((item, index) => (
                      <View key={`${item.id}-${index}`} style={styles.breakRow}>
                        <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurface }]}>
                          Break {index + 1}
                        </Text>
                        <Text style={[tokens.typography.monoSm, { color: tokens.colors.onSurfaceVariant }]}>
                          {formatTime(item.break_in)} – {formatTime(item.break_out)}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>

              <View style={styles.actions}>
                <PunchButton
                  label={isOnBreak ? "Break Out" : "Break In"}
                  icon={isOnBreak ? "play" : "coffee"}
                  variant="secondary"
                  onPress={() => void actions.handleBreakToggle()}
                />
                <PunchButton label="Punch Out" icon="log-out" variant="danger" onPress={confirmPunchOut} />
              </View>
            </Animated.View>
          ) : null}
        </ScrollView>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenWrapper: {
    padding: 0,
    gap: 0,
  },
  viewport: {
    flex: 1,
  },
  screenContent: {
    flexGrow: 1,
    padding: 16,
    gap: 16,
    paddingBottom: 32,
  },
  heroGroup: {
    gap: 16,
  },
  activeSection: {
    gap: 16,
  },
  heroCenter: {
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
  },
  heroDate: {
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  card: {
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  timerRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: 12,
  },
  metaGrid: {
    flexDirection: "row",
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  metaCell: {
    flex: 1,
    gap: 2,
  },
  idleFooter: {
    paddingTop: 10,
    borderTopWidth: 1,
  },
  requiredOutWrap: {
    gap: 8,
  },
  toggleButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  requiredOutReveal: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  breakTitleWrap: {
    flex: 1,
    gap: 2,
  },
  progressTrack: {
    height: 12,
    borderRadius: 999,
    overflow: "hidden",
    flexDirection: "row",
    gap: 2,
  },
  progressSegment: {
    height: "100%",
  },
  legendGrid: {
    flexDirection: "row",
    gap: 8,
  },
  legendTile: {
    flex: 1,
    paddingHorizontal: 8,
    paddingVertical: 6,
    alignItems: "center",
    gap: 2,
  },
  exceededBanner: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: "center",
  },
  breakListWrap: {
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 6,
  },
  breakRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
  },
  singleActionWrap: {
    flexDirection: "row",
    width: "100%",
  },
});
