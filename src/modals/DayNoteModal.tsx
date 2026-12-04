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
  const darkMode = state.settings.darkMode;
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
          <Text style={[tokens.typography.sectionHeading, { color: tokens.colors.onSurface }]}>
            {initialValue.trim() ? "View Note" : "Add Note"}
          </Text>
          {date ? <Text style={[tokens.typography.monoSm, { color: tokens.colors.outline }]}>{date}</Text> : null}
        </View>

        <TextInput
          multiline
          value={value}
          onChangeText={setValue}
          placeholder="Write something for this day..."
          placeholderTextColor={tokens.colors.outline}
          textAlignVertical="top"
          selectionColor={tokens.colors.primary}
          style={[
            styles.input,
            tokens.typography.body,
            {
              color: tokens.colors.onSurface,
              backgroundColor: darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow,
              borderColor: tokens.colors.outlineVariant,
              borderRadius: tokens.radius.card,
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
    gap: 14,
  },
  header: {
    gap: 4,
  },
  input: {
    minHeight: 140,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  actions: {
    flexDirection: "row",
    gap: 8,
  },
});
