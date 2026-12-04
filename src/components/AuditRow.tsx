import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import { useThemeTokens } from "@/theme";
import { AuditLogRecord, LeaveType } from "@/types";
import { formatCompactDuration, formatTime, formatTime24 } from "@/utils/formatters";
import { getLeaveTypeLabel } from "@/utils/leaveUtils";

export type ActivityCategory = "Punches" | "Leave" | "Edits";
export type ActivityTone = "brand" | "amber" | "blue" | "danger";

type ParsedSessionSnapshot = {
  punch_in?: string | null;
  punch_out?: string | null;
  breaks?: Array<{ break_in: string; break_out: string | null }>;
  working_hours_sec?: number;
  date?: string;
  paidLeave?: boolean;
  leaveType?: LeaveType;
  sessionId?: number;
  appliedSeconds?: number;
  targetDate?: string;
  sessions?: number;
  mode?: string;
};

function safeParseJson(raw: string | null): ParsedSessionSnapshot | null {
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as ParsedSessionSnapshot;
  } catch {
    return null;
  }
}

export function classifyAuditEvent(item: AuditLogRecord): {
  category: ActivityCategory;
  tone: ActivityTone;
  title: string;
  detail: string | null;
  hasDetailSheet: boolean;
} {
  const oldObj = safeParseJson(item.old_value);
  const newObj = safeParseJson(item.new_value);
  const hasDetailSheet = Boolean(item.old_value || item.new_value);

  switch (item.event_type) {
    case "PUNCH_IN":
      return {
        category: "Punches",
        tone: "brand",
        title: "Punched in",
        detail: null,
        hasDetailSheet,
      };
    case "PUNCH_OUT":
      return {
        category: "Punches",
        tone: "brand",
        title: "Punched out",
        detail: null,
        hasDetailSheet,
      };
    case "AUTO_PUNCH_OUT":
      return {
        category: "Punches",
        tone: "brand",
        title: "Auto punched out",
        detail: "Closed at scheduled work end",
        hasDetailSheet,
      };
    case "BREAK_IN":
      return {
        category: "Punches",
        tone: "amber",
        title: "Break started",
        detail: null,
        hasDetailSheet,
      };
    case "BREAK_OUT":
      return {
        category: "Punches",
        tone: "amber",
        title: "Break ended",
        detail: null,
        hasDetailSheet,
      };
    case "SESSION_CREATE":
      return {
        category: "Edits",
        tone: "blue",
        title: "Entry added",
        detail: null,
        hasDetailSheet,
      };
    case "SESSION_DELETE": {
      const range = oldObj?.punch_in
        ? `${formatTime24(oldObj.punch_in)} – ${oldObj.punch_out ? formatTime24(oldObj.punch_out) : "Live"}`
        : null;
      return {
        category: "Edits",
        tone: "danger",
        title: "Session deleted",
        detail: range,
        hasDetailSheet,
      };
    }
    case "PRIMARY_CHANGED":
      return {
        category: "Edits",
        tone: "blue",
        title: "Primary session changed",
        detail: oldObj?.punch_in
          ? `Previous primary ${formatTime24(oldObj.punch_in)} – ${formatTime24(oldObj.punch_out ?? null)}`
          : null,
        hasDetailSheet,
      };
    case "OVERTIME_APPLIED": {
      const mins = newObj?.appliedSeconds ? `${formatCompactDuration(newObj.appliedSeconds)}` : null;
      return {
        category: "Edits",
        tone: "blue",
        title: "Overtime applied",
        detail: mins ? `${mins} offset applied` : null,
        hasDetailSheet,
      };
    }
    case "DATA_IMPORT":
      return {
        category: "Edits",
        tone: "blue",
        title: "Backup restored",
        detail: newObj?.sessions !== undefined ? `${newObj.sessions} sessions imported` : null,
        hasDetailSheet,
      };
    case "SESSION_EDIT": {
      if (newObj && typeof newObj.paidLeave === "boolean") {
        const leaveLabel = newObj.leaveType ? getLeaveTypeLabel(newObj.leaveType) : "Paid leave";
        return {
          category: "Leave",
          tone: "amber",
          title: newObj.paidLeave ? `Marked ${leaveLabel.toLowerCase()}` : "Day type cleared",
          detail: null,
          hasDetailSheet,
        };
      }
      const beforeRange = oldObj?.punch_in
        ? `${formatTime24(oldObj.punch_in)}–${formatTime24(oldObj.punch_out ?? null)}`
        : null;
      const afterRange = newObj?.punch_in
        ? `${formatTime24(newObj.punch_in)}–${formatTime24(newObj.punch_out ?? null)}`
        : null;
      const detail =
        beforeRange && afterRange && beforeRange !== afterRange
          ? `${beforeRange} → ${afterRange}`
          : oldObj?.breaks?.length !== newObj?.breaks?.length
            ? `Breaks ${oldObj?.breaks?.length ?? 0} → ${newObj?.breaks?.length ?? 0}`
            : null;
      return {
        category: "Edits",
        tone: "blue",
        title: "Session edited",
        detail,
        hasDetailSheet,
      };
    }
    default:
      return {
        category: "Edits",
        tone: "blue",
        title: "Activity recorded",
        detail: item.description,
        hasDetailSheet,
      };
  }
}

export function formatAuditDetailRows(item: AuditLogRecord): Array<{ label: string; value: string }> {
  const oldObj = safeParseJson(item.old_value);
  const newObj = safeParseJson(item.new_value);
  const rows: Array<{ label: string; value: string }> = [];

  if (oldObj?.punch_in) {
    rows.push({
      label: "Before",
      value: `${formatTime24(oldObj.punch_in)} – ${oldObj.punch_out ? formatTime24(oldObj.punch_out) : "Live"}${
        oldObj.breaks?.length ? ` · ${oldObj.breaks.length} break${oldObj.breaks.length === 1 ? "" : "s"}` : ""
      }`,
    });
  } else if (item.old_value) {
    rows.push({ label: "Before", value: item.old_value });
  }

  if (newObj?.punch_in) {
    rows.push({
      label: "After",
      value: `${formatTime24(newObj.punch_in)} – ${newObj.punch_out ? formatTime24(newObj.punch_out) : "Live"}${
        newObj.breaks?.length ? ` · ${newObj.breaks.length} break${newObj.breaks.length === 1 ? "" : "s"}` : ""
      }`,
    });
  } else if (newObj && typeof newObj.paidLeave === "boolean") {
    rows.push({
      label: "Day type",
      value: newObj.paidLeave
        ? newObj.leaveType
          ? getLeaveTypeLabel(newObj.leaveType)
          : "Paid leave"
        : "Cleared",
    });
  } else if (newObj?.sessionId) {
    rows.push({ label: "Primary session", value: `#${newObj.sessionId}` });
  } else if (newObj?.appliedSeconds) {
    rows.push({
      label: "Offset applied",
      value: formatCompactDuration(newObj.appliedSeconds),
    });
  } else if (item.new_value) {
    rows.push({ label: "Details", value: item.new_value });
  }

  return rows;
}

export const AuditRow = memo(function AuditRow({
  item,
  showDivider = true,
  onOpenDetail,
}: {
  item: AuditLogRecord;
  showDivider?: boolean;
  onOpenDetail?: (item: AuditLogRecord) => void;
}) {
  const tokens = useThemeTokens();
  const parsed = classifyAuditEvent(item);

  const dotColor =
    parsed.tone === "danger"
      ? tokens.colors.danger
      : parsed.tone === "amber"
        ? tokens.colors.accentAmber
        : parsed.tone === "blue"
          ? tokens.colors.accentBlue
          : tokens.colors.brand;

  const content = (
    <View
      style={[
        styles.row,
        {
          minHeight: 56,
          paddingHorizontal: tokens.spacing.lg,
          paddingVertical: tokens.spacing.md,
          gap: tokens.spacing.md,
        },
      ]}
    >
      <View
        style={{
          width: tokens.sizes.dot,
          height: tokens.sizes.dot,
          borderRadius: tokens.radius.pill,
          backgroundColor: dotColor,
        }}
      />

      <View style={styles.textBlock}>
        <Text numberOfLines={1} style={[tokens.typography.bodyMedium, { color: tokens.colors.ink }]}>
          {parsed.title}
        </Text>
        {parsed.detail ? (
          <Text numberOfLines={2} style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
            {parsed.detail}
          </Text>
        ) : null}
      </View>

      <View style={[styles.trailing, { gap: tokens.spacing.xs }]}>
        <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
          {formatTime(item.timestamp)}
        </Text>
        {parsed.hasDetailSheet ? (
          <AppIcon name="chevron-right" size="inline" color={tokens.colors.inkMuted} />
        ) : null}
      </View>
    </View>
  );

  return (
    <View>
      {parsed.hasDetailSheet && onOpenDetail ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${parsed.title} at ${formatTime(item.timestamp)}${parsed.detail ? `, ${parsed.detail}` : ""}. View details.`}
          onPress={() => onOpenDetail(item)}
          style={({ pressed }) => ({
            backgroundColor: pressed ? tokens.colors.surfaceAlt : "transparent",
          })}
        >
          {content}
        </Pressable>
      ) : (
        content
      )}
      {showDivider ? (
        <View style={[styles.divider, { backgroundColor: tokens.colors.line, marginLeft: tokens.spacing.lg }]} />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  textBlock: {
    flex: 1,
    gap: 2,
  },
  trailing: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 0,
  },
  divider: {
    height: 1,
  },
});
