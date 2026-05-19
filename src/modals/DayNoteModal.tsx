import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { PunchButton } from "@/components/PunchButton";
import { BottomSheet } from "@/components/BottomSheet";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

export function DayNoteModal({
  visible,
  date,
  initialValue,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  date: string | null;
  initialValue: string;
  onCancel: () => void;
  onConfirm: (value: string) => void;
}) {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    if (visible) {
      setValue(initialValue);
    }
  }, [initialValue, visible]);

  return (
    <BottomSheet visible={visible} onClose={onCancel}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={[styles.title, { color: tokens.colors.text.primary }]}>
            {initialValue.trim() ? "View Note" : "Add Note"}
          </Text>
          {date ? <Text style={[styles.subtitle, { color: tokens.colors.text.secondary }]}>{date}</Text> : null}
        </View>

        <TextInput
          multiline
          value={value}
          onChangeText={setValue}
          placeholder="Write something for this day..."
          placeholderTextColor={tokens.colors.text.secondary}
          textAlignVertical="top"
          style={[
            styles.input,
            {
              color: tokens.colors.text.primary,
              backgroundColor: tokens.colors.background.tertiary,
              borderColor: tokens.colors.border,
            },
          ]}
        />

        <View style={styles.actions}>
          <PunchButton label="Cancel" variant="secondary" onPress={onCancel} />
          <PunchButton label="Confirm" icon="check" onPress={() => onConfirm(value)} />
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  header: {
    gap: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
  },
  subtitle: {
    fontSize: 14,
  },
  input: {
    minHeight: 140,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 15,
    lineHeight: 22,
  },
  actions: {
    flexDirection: "row",
    gap: 8,
  },
});
