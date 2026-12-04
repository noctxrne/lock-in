import { useEffect, useMemo, useState } from "react";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useThemeTokens } from "@/theme";
import { formatTime, pad, parseLocalDateTime, toIso } from "@/utils/formatters";
import { AppIcon } from "./AppIcon";
import { BottomSheet } from "./BottomSheet";
import { Button } from "./Button";
import { NumberStepper } from "./NumberStepper";

function parseTimeParts(value: string | null, fallbackIso: string): { hours: number; minutes: number; datePrefix: string } {
  const source = value ?? fallbackIso;
  if (/^\d{1,2}:\d{2}$/.test(source.trim())) {
    const [h, m] = source.trim().split(":").map(Number);
    return {
      hours: Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : 9,
      minutes: Number.isFinite(m) ? Math.min(59, Math.max(0, m)) : 0,
      datePrefix: fallbackIso.slice(0, 10),
    };
  }
  const dateObj = parseLocalDateTime(source);
  return {
    hours: dateObj.getHours(),
    minutes: dateObj.getMinutes(),
    datePrefix: source.slice(0, 10),
  };
}

export function TimeField({
  label,
  value,
  valueFormat = "12h",
  variant = "field",
  onChange,
  disabled = false,
  pickerBaseValue,
  accessibilityLabel,
}: {
  label?: string;
  value: string | null;
  valueFormat?: "12h" | "24h";
  variant?: "field" | "inline";
  onChange: (nextValue: string) => void;
  disabled?: boolean;
  pickerBaseValue?: string;
  accessibilityLabel?: string;
}) {
  const tokens = useThemeTokens();
  const [open, setOpen] = useState(false);
  const fallbackIso = pickerBaseValue ?? toIso(new Date());
  const parts = useMemo(() => parseTimeParts(value, fallbackIso), [fallbackIso, value]);
  const [draftHour, setDraftHour] = useState(parts.hours);
  const [draftMinute, setDraftMinute] = useState(parts.minutes);
  const [hourText, setHourText] = useState(pad(parts.hours));
  const [minuteText, setMinuteText] = useState(pad(parts.minutes));

  useEffect(() => {
    if (open) {
      setDraftHour(parts.hours);
      setDraftMinute(parts.minutes);
      setHourText(pad(parts.hours));
      setMinuteText(pad(parts.minutes));
    }
  }, [open, parts.hours, parts.minutes]);

  const dateValue = useMemo(() => {
    if (value && /^\d{1,2}:\d{2}$/.test(value.trim())) {
      return parseLocalDateTime(`${fallbackIso.slice(0, 10)}T${pad(parts.hours)}:${pad(parts.minutes)}:00`);
    }
    return parseLocalDateTime(value ?? fallbackIso);
  }, [fallbackIso, parts.hours, parts.minutes, value]);

  const displayText = useMemo(() => {
    if (disabled) {
      return "Active";
    }
    if (!value) {
      return "--:--";
    }
    if (valueFormat === "24h") {
      return `${pad(parts.hours)}:${pad(parts.minutes)}`;
    }
    return formatTime(value);
  }, [disabled, parts.hours, parts.minutes, value, valueFormat]);

  const commitTime = (hours: number, minutes: number) => {
    const safeH = Math.min(23, Math.max(0, hours));
    const safeM = Math.min(59, Math.max(0, minutes));
    if (valueFormat === "24h") {
      onChange(`${pad(safeH)}:${pad(safeM)}`);
    } else {
      onChange(`${parts.datePrefix}T${pad(safeH)}:${pad(safeM)}:00`);
    }
  };

  const handleNativeChange = (_event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === "android") {
      setOpen(false);
    }
    if (selectedDate) {
      commitTime(selectedDate.getHours(), selectedDate.getMinutes());
    }
  };

  const handleHourInput = (raw: string) => {
    const cleaned = raw.replace(/\D/g, "").slice(0, 2);
    setHourText(cleaned);
    const num = Number(cleaned);
    if (cleaned.length > 0 && Number.isFinite(num) && num >= 0 && num <= 23) {
      setDraftHour(num);
    }
  };

  const handleMinuteInput = (raw: string) => {
    const cleaned = raw.replace(/\D/g, "").slice(0, 2);
    setMinuteText(cleaned);
    const num = Number(cleaned);
    if (cleaned.length > 0 && Number.isFinite(num) && num >= 0 && num <= 59) {
      setDraftMinute(num);
    }
  };

  const trigger =
    variant === "inline" ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? `${label ?? "Time"}: ${displayText}`}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.inlineTrigger,
          {
            minHeight: tokens.sizes.touchMin,
            paddingHorizontal: tokens.spacing.sm,
            borderRadius: tokens.radius.control,
            gap: tokens.spacing.xs,
            backgroundColor: pressed ? tokens.colors.surfaceAlt : "transparent",
            opacity: disabled ? 0.45 : 1,
          },
        ]}
      >
        <Text style={[tokens.typography.heading, tokens.tabularNums, { color: tokens.colors.ink }]}>
          {displayText}
        </Text>
        <AppIcon name="chevron-down" size="inline" color={tokens.colors.inkMuted} />
      </Pressable>
    ) : (
      <View style={[styles.fieldContainer, { gap: tokens.spacing.xs }]}>
        {label ? (
          <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>{label}</Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel ?? `${label ?? "Time"}: ${displayText}`}
          disabled={disabled}
          onPress={() => setOpen(true)}
          style={({ pressed }) => [
            styles.fieldTrigger,
            {
              minHeight: tokens.sizes.touchMin,
              backgroundColor: pressed ? tokens.colors.line : tokens.colors.surfaceAlt,
              borderRadius: tokens.radius.control,
              paddingHorizontal: tokens.spacing.md,
              opacity: disabled ? 0.45 : 1,
            },
          ]}
        >
          <Text style={[tokens.typography.heading, tokens.tabularNums, { color: tokens.colors.ink }]}>
            {displayText}
          </Text>
          <AppIcon name="chevron-down" size="inline" color={tokens.colors.inkMuted} />
        </Pressable>
      </View>
    );

  return (
    <>
      {trigger}
      {open && !disabled && Platform.OS === "android" ? (
        <DateTimePicker
          value={dateValue}
          mode="time"
          display="default"
          is24Hour={valueFormat === "24h"}
          onChange={handleNativeChange}
        />
      ) : null}

      {Platform.OS !== "android" ? (
        <BottomSheet visible={open && !disabled} onClose={() => setOpen(false)}>
          <View style={[styles.sheetBody, { gap: tokens.spacing.lg }]}>
            <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>
              {label ?? "Select time"}
            </Text>

            {Platform.OS === "ios" ? (
              <DateTimePicker
                value={dateValue}
                mode="time"
                display="spinner"
                is24Hour={valueFormat === "24h"}
                onChange={handleNativeChange}
              />
            ) : (
              <View style={{ gap: tokens.spacing.lg }}>
                <View style={[styles.stepperGrid, { gap: tokens.spacing.lg }]}>
                  <View style={[styles.stepperCol, { gap: tokens.spacing.xs }]}>
                    <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>Hour</Text>
                    <NumberStepper
                      label="Hour"
                      valueText={hourText}
                      numericValue={draftHour}
                      min={0}
                      max={23}
                      onChangeText={handleHourInput}
                      onStep={(next) => {
                        setDraftHour(next);
                        setHourText(pad(next));
                      }}
                    />
                  </View>
                  <View style={[styles.stepperCol, { gap: tokens.spacing.xs }]}>
                    <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>Minute</Text>
                    <NumberStepper
                      label="Minute"
                      valueText={minuteText}
                      numericValue={draftMinute}
                      min={0}
                      max={59}
                      onChangeText={handleMinuteInput}
                      onStep={(next) => {
                        setDraftMinute(next);
                        setMinuteText(pad(next));
                      }}
                    />
                  </View>
                </View>

                <View style={[styles.minutePresets, { gap: tokens.spacing.sm }]}>
                  {[0, 15, 30, 45].map((preset) => {
                    const active = draftMinute === preset;
                    return (
                      <Pressable
                        key={preset}
                        accessibilityRole="button"
                        accessibilityLabel={`Set minute to ${pad(preset)}`}
                        onPress={() => {
                          setDraftMinute(preset);
                          setMinuteText(pad(preset));
                        }}
                        style={({ pressed }) => [
                          styles.presetChip,
                          {
                            minHeight: tokens.sizes.touchMin,
                            borderRadius: tokens.radius.control,
                            backgroundColor: active
                              ? tokens.colors.brandTint
                              : pressed
                                ? tokens.colors.line
                                : tokens.colors.surfaceAlt,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            tokens.typography.secondaryStrong,
                            tokens.tabularNums,
                            { color: active ? tokens.colors.brand : tokens.colors.inkMuted },
                          ]}
                        >
                          :{pad(preset)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            <View style={[styles.sheetActions, { gap: tokens.spacing.sm }]}>
              <Button label="Cancel" variant="secondary" flex onPress={() => setOpen(false)} />
              <Button
                label="Apply time"
                variant="primary"
                flex
                onPress={() => {
                  if (Platform.OS === "web") {
                    commitTime(draftHour, draftMinute);
                  }
                  setOpen(false);
                }}
              />
            </View>
          </View>
        </BottomSheet>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  inlineTrigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  fieldContainer: {
    width: "100%",
  },
  fieldTrigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sheetBody: {
    width: "100%",
  },
  stepperGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
  },
  stepperCol: {
    alignItems: "center",
    flex: 1,
  },
  minutePresets: {
    flexDirection: "row",
  },
  presetChip: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetActions: {
    flexDirection: "row",
  },
});
