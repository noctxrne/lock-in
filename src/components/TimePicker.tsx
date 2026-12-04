import { useEffect, useMemo, useState } from "react";
import { Feather } from "@expo/vector-icons";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";
import { formatTime, parseLocalDateTime, toIso } from "@/utils/formatters";

function normalizeTimeInput(raw: string) {
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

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
  const darkMode = state.settings.darkMode;
  const fallbackIso = value ?? pickerBaseValue ?? toIso(new Date());
  const [webText, setWebText] = useState(() => fallbackIso.slice(11, 16));
  const dateValue = useMemo(
    () => parseLocalDateTime(value ?? pickerBaseValue ?? toIso(new Date())),
    [pickerBaseValue, value],
  );

  useEffect(() => {
    if (value) {
      setWebText(value.slice(11, 16));
    }
  }, [value]);

  const handleChange = (_event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS !== "ios") {
      setOpen(false);
    }
    if (selectedDate) {
      onChange(toIso(selectedDate));
    }
  };

  if (Platform.OS === "web") {
    const datePrefix = fallbackIso.slice(0, 10);
    return (
      <View style={styles.container}>
        <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>{label}</Text>
        <TextInput
          editable={!disabled}
          value={disabled ? "--:--" : webText}
          placeholder="09:00"
          placeholderTextColor={tokens.colors.outline}
          selectionColor={tokens.colors.primary}
          onChangeText={(next) => {
            setWebText(next);
            const normalized = normalizeTimeInput(next);
            if (normalized) {
              onChange(`${datePrefix}T${normalized}:00`);
            }
          }}
          onBlur={() => {
            const normalized = normalizeTimeInput(webText);
            if (normalized) {
              setWebText(normalized);
              onChange(`${datePrefix}T${normalized}:00`);
            } else if (value) {
              setWebText(value.slice(11, 16));
            }
          }}
          style={[
            styles.button,
            tokens.typography.monoMd,
            {
              backgroundColor: darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow,
              borderColor: tokens.colors.outlineVariant,
              borderRadius: tokens.radius.input,
              color: tokens.colors.onSurface,
              opacity: disabled ? 0.45 : 1,
            },
          ]}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={[tokens.typography.badge, { color: tokens.colors.outline }]}>{label}</Text>
      <Pressable
        disabled={disabled}
        style={[
          styles.button,
          {
            backgroundColor: darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow,
            borderColor: tokens.colors.outlineVariant,
            borderRadius: tokens.radius.input,
            opacity: disabled ? 0.45 : 1,
          },
        ]}
        onPress={() => setOpen((current) => !current)}
      >
        <Text style={[tokens.typography.monoMd, { color: tokens.colors.onSurface }]}>{formatTime(value)}</Text>
        <Feather name="clock" size={16} color={tokens.colors.onSurfaceVariant} />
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
  button: {
    minHeight: 46,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
  },
});
