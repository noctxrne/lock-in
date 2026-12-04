import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { useThemeTokens } from "@/theme";
import { formatDateLabel } from "@/utils/formatters";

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
  const tokens = useThemeTokens();
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    if (visible) {
      setValue(initialValue);
    }
  }, [initialValue, visible]);

  return (
    <BottomSheet visible={visible} onClose={onCancel}>
      <ScrollView
        contentContainerStyle={{ gap: tokens.spacing.md }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>
            {initialValue.trim() ? "Edit day note" : "Add day note"}
          </Text>
          {date ? (
            <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
              {formatDateLabel(date)}
            </Text>
          ) : null}
        </View>

        <TextInput
          multiline
          value={value}
          onChangeText={setValue}
          placeholder="Add context for this date..."
          placeholderTextColor={tokens.colors.inkMuted}
          textAlignVertical="top"
          selectionColor={tokens.colors.brand}
          style={[
            styles.input,
            tokens.typography.body,
            {
              color: tokens.colors.ink,
              backgroundColor: tokens.colors.surfaceAlt,
              borderRadius: tokens.radius.card,
              paddingHorizontal: tokens.spacing.md,
              paddingVertical: tokens.spacing.md,
            },
          ]}
        />

        <View style={[styles.actions, { gap: tokens.spacing.sm }]}>
          <Button label="Cancel" variant="secondary" flex onPress={onCancel} />
          <Button label="Save note" variant="primary" icon="check" flex onPress={() => onConfirm(value)} />
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 2,
  },
  input: {
    minHeight: 132,
  },
  actions: {
    flexDirection: "row",
  },
});
