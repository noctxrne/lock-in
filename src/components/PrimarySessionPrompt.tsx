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

  return (
    <BottomSheet visible={visible} onClose={onDismiss}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: tokens.colors.text.primary }]}>
          Which session should be used as primary?
        </Text>
        <Text style={{ color: tokens.colors.text.secondary }}>
          Choose one now, or close this sheet and decide later. Until then, the day will be left without a primary session.
        </Text>
        <View style={styles.options}>
          {existingSessions.map((session) => (
            <View key={session.id} style={[styles.card, { backgroundColor: tokens.colors.background.tertiary, borderColor: tokens.colors.border }]}>
              <Text style={{ color: tokens.colors.text.secondary, fontWeight: "600" }}>Existing session</Text>
              <Text style={{ color: tokens.colors.text.primary, fontWeight: "700", fontSize: 16 }}>
                {formatTime(session.punch_in)} - {formatTime(session.punch_out)}
              </Text>
              <Text style={{ color: tokens.colors.text.secondary }}>Working {formatCompactDuration(session.working_hours_sec)}</Text>
              <View style={styles.buttonWrap}>
                <PunchButton label="Use as Primary" onPress={() => onPick(session.id)} />
              </View>
            </View>
          ))}
          {pendingSessionSummary ? (
            <View style={[styles.card, { backgroundColor: tokens.colors.background.tertiary, borderColor: tokens.colors.border }]}>
              <Text style={{ color: tokens.colors.text.secondary, fontWeight: "600" }}>New session</Text>
              <Text style={{ color: tokens.colors.text.primary, fontWeight: "700", fontSize: 16 }}>
                {formatTime(pendingSessionSummary.punchIn)} - {formatTime(pendingSessionSummary.punchOut)}
              </Text>
              <Text style={{ color: tokens.colors.text.secondary }}>Working {formatCompactDuration(pendingSessionSummary.workingHoursSec)}</Text>
              <View style={styles.buttonWrap}>
                <PunchButton label="Use as Primary" onPress={() => onPick("new")} />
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
  title: {
    fontSize: 18,
    fontWeight: "700",
  },
  scrollContent: {
    gap: 12,
    paddingBottom: 16,
  },
  options: {
    gap: 12,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  buttonWrap: {
    width: "100%",
  },
});
