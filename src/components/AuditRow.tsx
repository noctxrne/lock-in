import { memo, useState } from "react";
import { Feather } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AuditLogRecord } from "@/types";
import { formatDateTime } from "@/utils/formatters";
import { Badge } from "./Badge";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

export const AuditRow = memo(function AuditRow({ item }: { item: AuditLogRecord }) {
  const [expanded, setExpanded] = useState(false);
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const tone =
    item.event_type.includes("DELETE")
      ? "danger"
      : item.event_type.includes("EDIT")
        ? "warning"
        : item.event_type.includes("PRIMARY")
          ? "purple"
          : item.event_type.includes("BREAK")
            ? "default"
            : "accent";

  return (
    <Pressable onPress={() => setExpanded((current) => !current)} style={[styles.card, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}>
      <View style={styles.row}>
        <View style={styles.eventWrap}>
          <Feather
            name={item.event_type.includes("BREAK") ? "pause-circle" : item.event_type.includes("DELETE") ? "trash-2" : item.event_type.includes("EDIT") ? "edit-3" : "clock"}
            size={16}
            color={tokens.colors.text.secondary}
          />
          <Badge label={item.event_type} tone={tone as never} />
        </View>
        <Text style={[styles.timestamp, { color: tokens.colors.text.secondary }]}>{formatDateTime(item.timestamp)}</Text>
      </View>
      <Text style={[styles.description, { color: tokens.colors.text.primary }]}>{item.description}</Text>
      {expanded && (item.old_value || item.new_value) ? (
        <View style={[styles.diff, { backgroundColor: tokens.colors.background.tertiary }]}>
          {item.old_value ? <Text style={{ color: tokens.colors.text.secondary }}>Before: {item.old_value}</Text> : null}
          {item.new_value ? <Text style={{ color: tokens.colors.text.secondary }}>After: {item.new_value}</Text> : null}
        </View>
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  eventWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  timestamp: {
    fontSize: 12,
    flex: 1,
    textAlign: "right",
  },
  description: {
    lineHeight: 22,
  },
  diff: {
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
});
