import { useMemo, useState } from "react";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";
import { formatTime, parseLocalDateTime, toIso } from "@/utils/formatters";

export function TimePicker({
  label,
  value,
  onChange,
  disabled = false,
  pickerBaseValue,
}: {
  label: string;
  value: string | null;
  onChange: (nextIso: string) => void;
  disabled?: boolean;
  pickerBaseValue?: string;
}) {
  const [open, setOpen] = useState(false);
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const dateValue = useMemo(() => parseLocalDateTime(value ?? pickerBaseValue ?? new Date().toISOString().slice(0, 19)), [pickerBaseValue, value]);

  const handleChange = (_event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS !== "ios") {
      setOpen(false);
    }
    if (selectedDate) {
      onChange(toIso(selectedDate));
    }
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: tokens.colors.text.secondary }]}>{label}</Text>
      <Pressable
        disabled={disabled}
        style={[
          styles.button,
          {
            backgroundColor: tokens.colors.background.tertiary,
            borderColor: tokens.colors.border,
            opacity: disabled ? 0.45 : 1,
          },
        ]}
        onPress={() => setOpen((current) => !current)}
      >
        <Text style={{ color: tokens.colors.text.primary }}>{formatTime(value)}</Text>
      </Pressable>
      {open && !disabled ? (
        <DateTimePicker
          value={dateValue}
          mode="time"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          is24Hour={false}
          onChange={handleChange}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  label: {
    fontSize: 13,
  },
  button: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
});
