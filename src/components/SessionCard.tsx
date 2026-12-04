import { memo, useState } from "react";
import { Feather } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SessionWithBreaks } from "@/types";
import { formatCompactDuration, formatDateLabel, formatSignedDuration, formatTime } from "@/utils/formatters";
import { calculateBreakDurationSec } from "@/utils/timeCalculations";
import { Badge } from "./Badge";
import { PunchButton } from "./PunchButton";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

export const SessionCard = memo(function SessionCard({
  session,
  onEdit,
  onDelete,
  onSetPrimary,
}: {
  session: SessionWithBreaks;
  onEdit: () => void;
  onDelete: () => void;
  onSetPrimary?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const darkMode = state.settings.darkMode;
  const breakDuration = calculateBreakDurationSec(session.breaks, session.punch_out);
  const isLive = !session.punch_out;

  const balanceColor =
    session.overtime_sec > 0
      ? tokens.colors.success
      : session.shortfall_sec > 0
        ? tokens.colors.warning
        : tokens.colors.onSurfaceVariant;
  const balanceText =
    session.overtime_sec > 0
      ? formatSignedDuration(session.overtime_sec)
      : session.shortfall_sec > 0
        ? formatSignedDuration(-session.shortfall_sec)
        : "On target";

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: darkMode ? tokens.colors.surfaceLow : tokens.colors.surfaceLowest,
          borderColor: tokens.colors.outlineVariant,
          borderRadius: tokens.radius.card,
        },
      ]}
    >
      <Pressable onPress={() => setExpanded((current) => !current)} style={styles.header}>
        <View style={styles.headerText}>
          <Text style={[tokens.typography.monoMd, { color: tokens.colors.onSurface }]}>
            {formatTime(session.punch_in)} – {isLive ? "Live" : formatTime(session.punch_out)}
          </Text>
          <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
            {session.breaks.length} break{session.breaks.length === 1 ? "" : "s"} ({formatCompactDuration(breakDuration)}) · {formatCompactDuration(session.working_hours_sec)} worked
          </Text>
        </View>
        <View style={styles.headerRight}>
          <View style={styles.badges}>
            <Badge label={session.is_primary ? "Primary" : "Non-Primary"} tone={session.is_primary ? "purple" : "default"} />
            {session.is_manual ? <Badge label="Manual" tone="success" /> : <Badge label="Live" tone="accent" dot={isLive} />}
            {session.is_auto_out ? <Badge label="Auto Out" tone="warning" /> : null}
          </View>
        </View>
      </Pressable>

      <View style={[styles.footerMeta, { borderTopColor: tokens.colors.outlineVariant }]}>
        <Pressable onPress={() => setExpanded((current) => !current)} style={styles.metaLeft}>
          <Text style={[tokens.typography.bodySm, { color: balanceColor, fontWeight: "600" }]}>
            {formatDateLabel(session.date)} · {balanceText}
          </Text>
          <Feather
            name={expanded ? "chevron-up" : "chevron-down"}
            size={16}
            color={tokens.colors.onSurfaceVariant}
          />
        </Pressable>
        <View style={styles.quickActions}>
          {onSetPrimary ? (
            <Pressable
              onPress={onSetPrimary}
              style={[
                styles.chipButton,
                {
                  backgroundColor: tokens.colors.secondaryContainer,
                  borderRadius: tokens.radius.sm,
                },
              ]}
            >
              <Text style={[tokens.typography.badge, { color: tokens.colors.onSecondaryContainer }]}>Primary</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={onEdit}
            style={[
              styles.chipButton,
              {
                backgroundColor: darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow,
                borderColor: tokens.colors.outlineVariant,
                borderWidth: 1,
                borderRadius: tokens.radius.sm,
              },
            ]}
          >
            <Text style={[tokens.typography.badge, { color: tokens.colors.onSurface }]}>Edit</Text>
          </Pressable>
          <Pressable
            onPress={onDelete}
            style={[
              styles.chipButton,
              {
                backgroundColor: tokens.colors.errorContainer,
                borderRadius: tokens.radius.sm,
              },
            ]}
          >
            <Text style={[tokens.typography.badge, { color: tokens.colors.onErrorContainer }]}>Delete</Text>
          </Pressable>
        </View>
      </View>

      {expanded ? (
        <View style={styles.expanded}>
          <View
            style={[
              styles.detailBlock,
              {
                backgroundColor: darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow,
                borderColor: tokens.colors.outlineVariant,
                borderRadius: tokens.radius.sm,
              },
            ]}
          >
            <View style={styles.detailRow}>
              <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>Punch In</Text>
              <Text style={[tokens.typography.monoSm, { color: tokens.colors.onSurface }]}>{formatTime(session.punch_in)}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>Punch Out</Text>
              <Text style={[tokens.typography.monoSm, { color: tokens.colors.onSurface }]}>{formatTime(session.punch_out)}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>Daily Balance</Text>
              <Text style={[tokens.typography.monoSm, { color: balanceColor }]}>
                {session.overtime_sec > 0 ? `Credit ${formatSignedDuration(session.overtime_sec)}` : session.shortfall_sec > 0 ? `Shortfall ${formatSignedDuration(-session.shortfall_sec)}` : "On target"}
              </Text>
            </View>
          </View>

          {session.breaks.map((item, index) => {
            const itemBreakDuration = calculateBreakDurationSec([item], session.punch_out);
            return (
              <View
                key={item.id}
                style={[
                  styles.breakDetailBlock,
                  {
                    backgroundColor: darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow,
                    borderColor: tokens.colors.outlineVariant,
                    borderRadius: tokens.radius.sm,
                  },
                ]}
              >
                <View style={styles.breakDetailText}>
                  <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>Break {index + 1}</Text>
                  <Text style={[tokens.typography.monoSm, { color: tokens.colors.onSurface }]}>
                    {formatTime(item.break_in)} – {formatTime(item.break_out)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.breakDurationPill,
                    {
                      borderColor: tokens.colors.outlineVariant,
                      backgroundColor: darkMode ? tokens.colors.surfaceLow : tokens.colors.surfaceLowest,
                      borderRadius: tokens.radius.sm,
                    },
                  ]}
                >
                  <Text style={[tokens.typography.monoSm, { color: tokens.colors.onSurface }]}>
                    {formatCompactDuration(itemBreakDuration)}
                  </Text>
                </View>
              </View>
            );
          })}

          {onSetPrimary ? (
            <PunchButton
              label="Set as Primary"
              icon="target"
              variant="secondary"
              size="compact"
              onPress={onSetPrimary}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  headerRight: {
    alignItems: "flex-end",
  },
  badges: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 6,
  },
  footerMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 8,
  },
  metaLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flex: 1,
  },
  quickActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  chipButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  expanded: {
    gap: 8,
  },
  detailBlock: {
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  breakDetailBlock: {
    borderWidth: 1,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  breakDetailText: {
    flex: 1,
    gap: 2,
  },
  breakDurationPill: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: "center",
    justifyContent: "center",
  },
});
