import { memo, useState } from "react";
import { Feather } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SessionWithBreaks } from "@/types";
import { formatCompactDuration, formatSignedDuration, formatTime } from "@/utils/formatters";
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
  onEdit: (sessionId: number) => void;
  onDelete: (sessionId: number) => void;
  onSetPrimary?: (date: string, sessionId: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const breakDuration = calculateBreakDurationSec(session.breaks, session.punch_out);

  return (
    <View style={[styles.card, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}>
      <Pressable onPress={() => setExpanded((current) => !current)} style={styles.header}>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: tokens.colors.text.primary }]}>
            {formatTime(session.punch_in)} - {formatTime(session.punch_out)}
          </Text>
          <View style={styles.badges}>
            <Badge label={session.is_primary ? "Primary" : "Non-Primary"} tone={session.is_primary ? "accent" : "default"} />
            {session.is_manual ? <Badge label="Manual" tone="success" /> : <Badge label="Live" tone="default" />}
            {session.is_auto_out ? <Badge label="Auto Out" tone="warning" /> : null}
          </View>
        </View>
        <View style={styles.toggleWrap}>
          <Text style={{ color: tokens.colors.text.secondary, fontWeight: "600" }}>
            {expanded ? "Hide" : "Details"}
          </Text>
          <Feather
            name={expanded ? "chevron-up" : "chevron-down"}
            size={18}
            color={tokens.colors.text.secondary}
          />
        </View>
      </Pressable>

      <View style={styles.stats}>
        <Text style={{ color: tokens.colors.text.secondary }}>{session.breaks.length} breaks</Text>
        <Text style={{ color: tokens.colors.text.primary }}>Break total {formatCompactDuration(breakDuration)}</Text>
        <Text style={{ color: tokens.colors.text.primary }}>Working {formatCompactDuration(session.working_hours_sec)}</Text>
        <Text style={{ color: session.overtime_sec > 0 ? tokens.colors.success : session.shortfall_sec > 0 ? tokens.colors.warning : tokens.colors.text.secondary }}>
          {session.overtime_sec > 0 ? formatSignedDuration(session.overtime_sec) : session.shortfall_sec > 0 ? formatSignedDuration(-session.shortfall_sec) : "On target"}
        </Text>
      </View>

      {expanded ? (
        <View style={styles.expanded}>
          <View style={[styles.detailBlock, { backgroundColor: tokens.colors.background.tertiary }]}>
            <Text style={[styles.detailLabel, { color: tokens.colors.text.secondary }]}>Punch In</Text>
            <Text style={{ color: tokens.colors.text.primary }}>{formatTime(session.punch_in)}</Text>
            <Text style={[styles.detailLabel, { color: tokens.colors.text.secondary }]}>Punch Out</Text>
            <Text style={{ color: tokens.colors.text.primary }}>{formatTime(session.punch_out)}</Text>
          </View>
          {session.breaks.map((item) => {
            const itemBreakDuration = calculateBreakDurationSec([item], session.punch_out);
            return (
              <View key={item.id} style={[styles.breakDetailBlock, { backgroundColor: tokens.colors.background.tertiary }]}>
                <View style={styles.breakDetailText}>
                  <Text style={[styles.detailLabel, { color: tokens.colors.text.secondary }]}>Break In</Text>
                  <Text style={{ color: tokens.colors.text.primary }}>{formatTime(item.break_in)}</Text>
                  <Text style={[styles.detailLabel, { color: tokens.colors.text.secondary }]}>Break Out</Text>
                  <Text style={{ color: tokens.colors.text.primary }}>{formatTime(item.break_out)}</Text>
                </View>
                <View style={[styles.breakDurationPill, { borderColor: tokens.colors.border, backgroundColor: tokens.colors.background.secondary }]}>
                  <Text style={[styles.breakDurationLabel, { color: tokens.colors.text.secondary }]}>Duration</Text>
                  <Text style={[styles.breakDurationValue, { color: tokens.colors.text.primary }]}>
                    {formatCompactDuration(itemBreakDuration)}
                  </Text>
                </View>
              </View>
            );
          })}
          <View style={[styles.detailBlock, { backgroundColor: tokens.colors.background.tertiary }]}>
            <Text style={[styles.detailLabel, { color: tokens.colors.text.secondary }]}>Daily Balance</Text>
            <Text style={{ color: session.overtime_sec > 0 ? tokens.colors.success : session.shortfall_sec > 0 ? tokens.colors.warning : tokens.colors.text.primary }}>
              {session.overtime_sec > 0 ? `Credit ${formatSignedDuration(session.overtime_sec)}` : session.shortfall_sec > 0 ? `Shortfall ${formatSignedDuration(-session.shortfall_sec)}` : "On target"}
            </Text>
          </View>
          <View style={styles.actions}>
            {onSetPrimary && !session.is_primary ? (
              <PunchButton
                label="Set as Primary"
                icon="target"
                variant="secondary"
                size="compact"
                onPress={() => onSetPrimary(session.date, session.id)}
              />
            ) : null}
            <PunchButton label="Edit" icon="edit-2" variant="secondary" size="compact" onPress={() => onEdit(session.id)} />
            <PunchButton label="Delete" icon="trash-2" variant="danger" size="compact" onPress={() => onDelete(session.id)} />
          </View>
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  headerText: {
    flex: 1,
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
  },
  badges: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  stats: {
    gap: 6,
  },
  expanded: {
    gap: 12,
  },
  toggleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  detailBlock: {
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  breakDetailBlock: {
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  breakDetailText: {
    flex: 1,
    gap: 4,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  breakDurationPill: {
    minWidth: 78,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  breakDurationLabel: {
    fontSize: 11,
    fontWeight: "600",
  },
  breakDurationValue: {
    fontSize: 13,
    fontWeight: "700",
  },
  actions: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 8,
  },
});
