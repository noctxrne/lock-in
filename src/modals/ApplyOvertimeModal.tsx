import { useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { PunchButton } from "@/components/PunchButton";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";
import { formatCompactDuration } from "@/utils/formatters";

export function ApplyOvertimeModal({
  visible,
  targetDate,
  shortfallSec,
  availableBankSec,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  targetDate: string | null;
  shortfallSec: number;
  availableBankSec: number;
  onCancel: () => void;
  onConfirm: (payload: { appliedSeconds: number; note?: string }) => void;
}) {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const maxSeconds = Math.min(shortfallSec, availableBankSec);
  const [minutes, setMinutes] = useState(String(Math.floor(maxSeconds / 60)));
  const [note, setNote] = useState("");

  useEffect(() => {
    setMinutes(String(Math.floor(maxSeconds / 60)));
    setNote("");
  }, [maxSeconds, visible]);

  return (
    <BottomSheet visible={visible} onClose={onCancel}>
      <Text style={[styles.title, { color: tokens.colors.text.primary }]}>Apply Overtime</Text>
      <Text style={{ color: tokens.colors.text.secondary }}>{targetDate}</Text>
      <Text style={{ color: tokens.colors.text.primary }}>{formatCompactDuration(shortfallSec)} shortfall</Text>
      <Text style={{ color: tokens.colors.text.primary }}>{formatCompactDuration(availableBankSec)} available</Text>
      <TextInput
        value={minutes}
        onChangeText={setMinutes}
        keyboardType="numeric"
        placeholder="Minutes to apply"
        placeholderTextColor={tokens.colors.text.secondary}
        style={[styles.input, { backgroundColor: tokens.colors.background.tertiary, color: tokens.colors.text.primary, borderColor: tokens.colors.border }]}
      />
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="Optional note"
        placeholderTextColor={tokens.colors.text.secondary}
        style={[styles.input, { backgroundColor: tokens.colors.background.tertiary, color: tokens.colors.text.primary, borderColor: tokens.colors.border }]}
      />
      <View style={styles.footer}>
        <PunchButton label="Cancel" variant="secondary" onPress={onCancel} />
        <PunchButton
          label="Confirm"
          onPress={() =>
            onConfirm({
              appliedSeconds: Math.min(maxSeconds, Math.max(0, Number(minutes) * 60)),
              note: note || undefined,
            })
          }
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 20,
    fontWeight: "700",
  },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  footer: {
    flexDirection: "row",
    gap: 8,
  },
});
