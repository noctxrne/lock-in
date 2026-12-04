import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import { Tag } from "@/components/Tag";
import { useThemeTokens } from "@/theme";
import { SessionWithBreaks } from "@/types";
import { formatCompactDuration, formatHoursMinutes, formatSignedDuration, formatTime24 } from "@/utils/formatters";
import { calculateBreakDurationSec } from "@/utils/timeCalculations";

export const SessionCard = memo(function SessionCard({
  session,
  onEdit,
  onDelete,
  onSetPrimary,
  showDivider = true,
}: {
  session: SessionWithBreaks;
  onEdit: () => void;
  onDelete: () => void;
  onSetPrimary?: () => void;
  showDivider?: boolean;
}) {
  const tokens = useThemeTokens();
  const breakDuration = calculateBreakDurationSec(session.breaks, session.punch_out);
  const isLive = !session.punch_out;

  const balanceText =
    session.overtime_sec > 0
      ? formatSignedDuration(session.overtime_sec)
      : session.shortfall_sec > 0
        ? formatSignedDuration(-session.shortfall_sec)
        : "On target";

  const balanceColor =
    session.overtime_sec > 0
      ? tokens.colors.brand
      : session.shortfall_sec > 0
        ? tokens.colors.accentAmber
        : tokens.colors.inkMuted;

  const metaParts: string[] = [];
  if (session.breaks.length > 0) {
    metaParts.push(
      `${session.breaks.length} break${session.breaks.length === 1 ? "" : "s"} (${formatCompactDuration(breakDuration)})`,
    );
  }
  if (!isLive) {
    metaParts.push(balanceText);
  }
  if (session.is_auto_out) {
    metaParts.push("Auto out");
  }

  return (
    <View>
      <View style={styles.rowWrap}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Session ${formatTime24(session.punch_in)} to ${isLive ? "Live" : formatTime24(session.punch_out)}, ${formatHoursMinutes(session.working_hours_sec)}. Tap to edit.`}
          onPress={onEdit}
          style={({ pressed }) => [
            styles.mainRow,
            {
              minHeight: tokens.sizes.touchMin,
              paddingHorizontal: tokens.spacing.lg,
              paddingTop: tokens.spacing.md,
              paddingBottom: tokens.spacing.xs,
              backgroundColor: pressed ? tokens.colors.surfaceAlt : "transparent",
            },
          ]}
        >
          <View style={styles.leftCol}>
            <Text style={[tokens.typography.heading, tokens.tabularNums, { color: tokens.colors.ink }]}>
              {formatTime24(session.punch_in)} – {isLive ? "Live" : formatTime24(session.punch_out)}
            </Text>
            {metaParts.length > 0 ? (
              <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: balanceColor }]}>
                {metaParts.join(" · ")}
              </Text>
            ) : null}
          </View>

          <View style={[styles.rightCol, { gap: tokens.spacing.xs }]}>
            <Text style={[tokens.typography.heading, tokens.tabularNums, { color: tokens.colors.ink }]}>
              {isLive ? "Live" : formatHoursMinutes(session.working_hours_sec)}
            </Text>
            <AppIcon name="chevron-right" size="inline" color={tokens.colors.inkMuted} />
          </View>
        </Pressable>

        <View
          style={[
            styles.footerRow,
            {
              paddingHorizontal: tokens.spacing.lg,
              paddingBottom: tokens.spacing.sm,
              gap: tokens.spacing.sm,
            },
          ]}
        >
          <View style={[styles.tagGroup, { gap: tokens.spacing.xs }]}>
            <Tag label={session.is_primary ? "Primary" : "Secondary"} tone={session.is_primary ? "brand" : "neutral"} />
            {session.is_manual ? <Tag label="Manual" tone="blue" /> : null}
          </View>

          <View style={[styles.actionGroup, { gap: tokens.spacing.xs }]}>
            {onSetPrimary ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Set as primary session"
                onPress={onSetPrimary}
                style={({ pressed }) => [
                  styles.inlineAction,
                  {
                    minHeight: tokens.sizes.touchMin,
                    paddingHorizontal: tokens.spacing.sm,
                    borderRadius: tokens.radius.control,
                    backgroundColor: pressed ? tokens.colors.brandTint : "transparent",
                  },
                ]}
              >
                <Text style={[tokens.typography.secondaryStrong, { color: tokens.colors.brand }]}>
                  Set primary
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Delete session"
              onPress={onDelete}
              style={({ pressed }) => [
                styles.inlineAction,
                {
                  minHeight: tokens.sizes.touchMin,
                  paddingHorizontal: tokens.spacing.sm,
                  borderRadius: tokens.radius.control,
                  backgroundColor: pressed ? tokens.colors.dangerTint : "transparent",
                },
              ]}
            >
              <Text style={[tokens.typography.secondaryStrong, { color: tokens.colors.danger }]}>
                Delete
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
      {showDivider ? (
        <View style={[styles.divider, { backgroundColor: tokens.colors.line, marginLeft: tokens.spacing.lg }]} />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  rowWrap: {
    width: "100%",
  },
  mainRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  leftCol: {
    flex: 1,
    gap: 2,
  },
  rightCol: {
    flexDirection: "row",
    alignItems: "center",
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
  },
  tagGroup: {
    flexDirection: "row",
    alignItems: "center",
  },
  actionGroup: {
    flexDirection: "row",
    alignItems: "center",
  },
  inlineAction: {
    justifyContent: "center",
    alignItems: "center",
  },
  divider: {
    height: 1,
  },
});
