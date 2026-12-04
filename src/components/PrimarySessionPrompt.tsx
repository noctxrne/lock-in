import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SessionWithBreaks } from "@/types";
import { BottomSheet } from "./BottomSheet";
import { PunchButton } from "./PunchButton";
import { formatCompactDuration, formatTime } from "@/utils/formatters";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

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
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const darkMode = state.settings.darkMode;

  return (
    <BottomSheet visible={visible} onClose={onDismiss}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={[tokens.typography.sectionHeading, { color: tokens.colors.onSurface }]}>
          Which session should be used as primary?
        </Text>
        <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
          Choose one now, or close this sheet and decide later. Until then, the day will be left without a primary session.
        </Text>
        <View style={styles.options}>
          {existingSessions.map((session) => (
            <View
              key={session.id}
              style={[
                styles.card,
                {
                  backgroundColor: darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow,
                  borderColor: tokens.colors.outlineVariant,
                  borderRadius: tokens.radius.card,
                },
              ]}
            >
              <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>Existing session</Text>
              <Text style={[tokens.typography.monoMd, { color: tokens.colors.onSurface }]}>
                {formatTime(session.punch_in)} – {formatTime(session.punch_out)}
              </Text>
              <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
                Working {formatCompactDuration(session.working_hours_sec)}
              </Text>
              <View style={styles.buttonWrap}>
                <PunchButton size="compact" label="Use as Primary" onPress={() => onPick(session.id)} />
              </View>
            </View>
          ))}
          {pendingSessionSummary ? (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow,
                  borderColor: tokens.colors.outlineVariant,
                  borderRadius: tokens.radius.card,
                },
              ]}
            >
              <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>New session</Text>
              <Text style={[tokens.typography.monoMd, { color: tokens.colors.onSurface }]}>
                {formatTime(pendingSessionSummary.punchIn)} – {formatTime(pendingSessionSummary.punchOut)}
              </Text>
              <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
                Working {formatCompactDuration(pendingSessionSummary.workingHoursSec)}
              </Text>
              <View style={styles.buttonWrap}>
                <PunchButton size="compact" label="Use as Primary" onPress={() => onPick("new")} />
              </View>
            </View>
          ) : null}
        </View>
        <View style={styles.buttonWrap}>
          <PunchButton label="Decide Later" variant="secondary" onPress={onDismiss} />
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    gap: 12,
    paddingBottom: 16,
  },
  options: {
    gap: 10,
  },
  card: {
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  buttonWrap: {
    width: "100%",
  },
});
