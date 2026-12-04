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
  const darkMode = state.settings.darkMode;

  const tone =
    item.event_type.includes("DELETE")
      ? "danger"
      : item.event_type.includes("EDIT")
        ? "warning"
        : item.event_type.includes("PRIMARY")
          ? "purple"
          : item.event_type.includes("BREAK_OUT") || item.event_type.includes("PUNCH_OUT")
            ? "success"
            : item.event_type.includes("BREAK")
              ? "default"
              : "accent";

  const hasDiff = Boolean(item.old_value || item.new_value);

  return (
    <Pressable
      onPress={() => {
        if (hasDiff) {
          setExpanded((current) => !current);
        }
      }}
      style={[
        styles.card,
        {
          backgroundColor: darkMode ? tokens.colors.surfaceLow : tokens.colors.surfaceLowest,
          borderColor: tokens.colors.outlineVariant,
          borderRadius: tokens.radius.card,
        },
      ]}
    >
      <View style={styles.row}>
        <Badge label={item.event_type} tone={tone} />
        <View style={styles.rightMeta}>
          <Text style={[tokens.typography.monoSm, { color: tokens.colors.outline }]}>
            {formatDateTime(item.timestamp)}
          </Text>
          {hasDiff ? (
            <Feather
              name={expanded ? "chevron-up" : "chevron-down"}
              size={14}
              color={tokens.colors.outline}
            />
          ) : null}
        </View>
      </View>

      <Text style={[tokens.typography.body, { color: tokens.colors.onSurface }]}>
        {item.description}
      </Text>

      {expanded && hasDiff ? (
        <View
          style={[
            styles.diff,
            {
              backgroundColor: darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow,
              borderColor: tokens.colors.outlineVariant,
              borderRadius: tokens.radius.sm,
            },
          ]}
        >
          {item.old_value ? (
            <View style={styles.diffBlock}>
              <Text style={[tokens.typography.badge, { color: tokens.colors.onSurfaceVariant }]}>Before</Text>
              <Text style={[tokens.typography.monoSm, { color: tokens.colors.onSurface }]}>{item.old_value}</Text>
            </View>
          ) : null}
          {item.new_value ? (
            <View style={styles.diffBlock}>
              <Text style={[tokens.typography.badge, { color: tokens.colors.onSurfaceVariant }]}>After</Text>
              <Text style={[tokens.typography.monoSm, { color: tokens.colors.onSurface }]}>{item.new_value}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  rightMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
  diff: {
    borderWidth: 1,
    padding: 10,
    gap: 6,
  },
  diffBlock: {
    gap: 2,
  },
});
