import { ScrollView, StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { ListRow } from "@/components/ListRow";
import { useThemeTokens } from "@/theme";
import { SessionWithBreaks } from "@/types";
import { formatCompactDuration, formatTime24 } from "@/utils/formatters";

export function PrimarySessionPrompt({
  visible,
  existingSessions,
  pendingSessionSummary,
  onPick,
  onDismiss,
}: {
  visible: boolean;
  existingSessions: SessionWithBreaks[];
  pendingSessionSummary: { punchIn: string; punchOut: string | null; workingHoursSec: number } | null;
  onPick: (choice: number | "new") => void;
  onDismiss: () => void;
}) {
  const tokens = useThemeTokens();

  return (
    <BottomSheet visible={visible} onClose={onDismiss}>
      <ScrollView
        contentContainerStyle={{ gap: tokens.spacing.md, paddingBottom: tokens.spacing.md }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>
            Choose primary session
          </Text>
          <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
            Only one session counts toward daily totals. Choose now or decide later.
          </Text>
        </View>

        <View
          style={[
            styles.listCard,
            {
              backgroundColor: tokens.colors.surface,
              borderColor: tokens.colors.line,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          {existingSessions.map((session, index) => (
            <ListRow
              key={session.id}
              title={`${formatTime24(session.punch_in)} – ${formatTime24(session.punch_out)}`}
              subtitle={`Existing · ${formatCompactDuration(session.working_hours_sec)} worked`}
              trailing={
                <Text style={[tokens.typography.secondaryStrong, { color: tokens.colors.brand }]}>
                  Use primary
                </Text>
              }
              showDivider={Boolean(pendingSessionSummary) || index < existingSessions.length - 1}
              dividerInset={tokens.spacing.lg}
              onPress={() => onPick(session.id)}
            />
          ))}

          {pendingSessionSummary ? (
            <ListRow
              title={`${formatTime24(pendingSessionSummary.punchIn)} – ${formatTime24(pendingSessionSummary.punchOut)}`}
              subtitle={`New entry · ${formatCompactDuration(pendingSessionSummary.workingHoursSec)} worked`}
              trailing={
                <Text style={[tokens.typography.secondaryStrong, { color: tokens.colors.brand }]}>
                  Use primary
                </Text>
              }
              showDivider={false}
              onPress={() => onPick("new")}
            />
          ) : null}
        </View>

        <Button label="Decide later" variant="secondary" fullWidth onPress={onDismiss} />
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 4,
  },
  listCard: {
    borderWidth: 1,
    overflow: "hidden",
  },
});
