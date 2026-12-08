import { Feather } from "@expo/vector-icons";
import { useState } from "react";
import { Alert, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { PunchButton } from "@/components/PunchButton";
import { Screen } from "@/components/Screen";
import { SectionHeader } from "@/components/SectionHeader";
import { exportAppData, importAppData } from "@/db/appData";
import { useSettings } from "@/hooks/useSettings";
import { DataTransferModal } from "@/modals/DataTransferModal";
import { useThemeTokens } from "@/theme";
import { useAppContext } from "@/context/AppContext";
import { formatLeaveAmount } from "@/utils/leaveUtils";

function SettingRow({
  label,
  icon,
  error,
  children,
}: {
  label: string;
  icon: keyof typeof Feather.glyphMap;
  error?: string;
  children: React.ReactNode;
}) {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  return (
    <View style={[styles.row, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}>
      <View style={styles.labelRow}>
        <Feather name={icon} size={15} color={tokens.colors.text.secondary} />
        <Text style={{ color: tokens.colors.text.primary, fontWeight: "600" }}>{label}</Text>
      </View>
      {children}
      {error ? <Text style={[styles.errorText, { color: tokens.colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

function isValidTime(value: string) {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(value);
}

function normalizeFlexibleTime(value: string) {
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) {
    return trimmed;
  }
  const [, hourString, minuteString] = match;
  const hours = Number(hourString);
  const minutes = Number(minuteString);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return trimmed;
  }
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function isAcceptedTime(value: string) {
  return isValidTime(normalizeFlexibleTime(value));
}

function toTimeMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export function SettingsScreen() {
  const { settings, saveSettings, updateSetting } = useSettings();
  const { state, pushToast, refreshAll } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const [infoTapCount, setInfoTapCount] = useState(0);
  const [dataTransferVisible, setDataTransferVisible] = useState(false);
  const [draft, setDraft] = useState(settings);
  const [rawValues, setRawValues] = useState({
    requiredWorkHours: String(settings.requiredWorkHours),
    breakAllowanceMinutes: String(settings.breakAllowanceMinutes),
    breakWarningThresholdMinutes: String(settings.breakWarningThresholdMinutes),
    annualCasualLeaveCount: String(settings.annualCasualLeaveCount),
    annualSickLeaveCount: String(settings.annualSickLeaveCount),
  });

  const isDirty = JSON.stringify(draft) !== JSON.stringify(settings);
  const errors: Record<string, string> = {};
  if (!draft.workStartTime.trim()) {
    errors.workStartTime = "Work start time is required.";
  } else if (!isAcceptedTime(draft.workStartTime.trim())) {
    errors.workStartTime = "Use time like 9:00 or 09:00.";
  }
  if (!draft.workEndTime.trim()) {
    errors.workEndTime = "Work end time is required.";
  } else if (!isAcceptedTime(draft.workEndTime.trim())) {
    errors.workEndTime = "Use time like 18:00.";
  }
  if (!rawValues.requiredWorkHours.trim()) {
    errors.requiredWorkHours = "Required work hours are needed.";
  } else if (!(draft.requiredWorkHours > 0)) {
    errors.requiredWorkHours = "Required work hours must be more than 0.";
  }
  if (!rawValues.breakAllowanceMinutes.trim()) {
    errors.breakAllowanceMinutes = "Break allowance is required.";
  } else if (draft.breakAllowanceMinutes < 0) {
    errors.breakAllowanceMinutes = "Break allowance cannot be negative.";
  }
  if (!rawValues.breakWarningThresholdMinutes.trim()) {
    errors.breakWarningThresholdMinutes = "Warning threshold is required.";
  } else if (draft.breakWarningThresholdMinutes < 0) {
    errors.breakWarningThresholdMinutes = "Warning threshold cannot be negative.";
  } else if (draft.breakWarningThresholdMinutes > draft.breakAllowanceMinutes) {
    errors.breakWarningThresholdMinutes = "Warning threshold cannot exceed break allowance.";
  }
  if (!rawValues.annualCasualLeaveCount.trim()) {
    errors.annualCasualLeaveCount = "Annual casual leave count is required.";
  } else if (draft.annualCasualLeaveCount < 0) {
    errors.annualCasualLeaveCount = "Annual casual leave count cannot be negative.";
  }
  if (!rawValues.annualSickLeaveCount.trim()) {
    errors.annualSickLeaveCount = "Annual sick leave count is required.";
  } else if (draft.annualSickLeaveCount < 0) {
    errors.annualSickLeaveCount = "Annual sick leave count cannot be negative.";
  }
  const normalizedStart = normalizeFlexibleTime(draft.workStartTime.trim());
  const normalizedEnd = normalizeFlexibleTime(draft.workEndTime.trim());
  if (isValidTime(normalizedStart) && isValidTime(normalizedEnd) && toTimeMinutes(normalizedEnd) <= toTimeMinutes(normalizedStart)) {
    errors.workEndTime = "End time must be later than start time.";
  }
  const hasErrors = Object.keys(errors).length > 0;
  const infoTextColor = state.settings.darkMode ? tokens.colors.text.secondary : tokens.colors.text.primary;
  const casualUsed = state.reportSummary?.casualLeaveUsed ?? 0;
  const sickUsed = state.reportSummary?.sickLeaveUsed ?? 0;
  const hasLeaveConflict = draft.annualCasualLeaveCount < casualUsed || draft.annualSickLeaveCount < sickUsed;

  const handleInfoIconTap = () => {
    const nextCount = infoTapCount + 1;
    if (nextCount >= 5) {
      setInfoTapCount(0);
      setDataTransferVisible(true);
      return;
    }
    setInfoTapCount(nextCount);
  };

  const handleGenerateExport = async () => {
    try {
      const exportValue = await exportAppData();
      const fileUri = `${FileSystem.documentDirectory ?? FileSystem.cacheDirectory}lock-in-backup.json`;
      await FileSystem.writeAsStringAsync(fileUri, exportValue);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: "application/json",
          dialogTitle: "Export Lock-In data",
          UTI: "public.json",
        });
      }
      pushToast("success", "JSON export created.");
    } catch (error) {
      pushToast("error", error instanceof Error ? error.message : "Could not export app data.");
    }
  };

  const importFromJsonFile = async (mode: "merge" | "replace") => {
    let cachedPickUri: string | null = null;
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: "application/json",
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (picked.canceled || !picked.assets?.[0]?.uri) {
        return;
      }

      cachedPickUri = picked.assets[0].uri;
      const raw = await FileSystem.readAsStringAsync(cachedPickUri);
      await importAppData(raw, mode);
      await refreshAll();
      pushToast("success", mode === "replace" ? "JSON backup restored." : "JSON backup merged.");
      setDataTransferVisible(false);
    } catch (error) {
      pushToast("error", error instanceof Error ? error.message : "Could not import JSON file.");
    } finally {
      if (cachedPickUri) {
        await FileSystem.deleteAsync(cachedPickUri, { idempotent: true }).catch(() => undefined);
      }
    }
  };

  const handleImportJson = () => {
    Alert.alert(
      "Import JSON backup",
      "Do you want to merge the file into the current app data, or replace the current app data with the file?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Merge", onPress: () => void importFromJsonFile("merge") },
        { text: "Replace", style: "destructive", onPress: () => void importFromJsonFile("replace") },
      ],
    );
  };

  return (
    <Screen>
      <SectionHeader icon="briefcase" title="Work Setup" subtitle="Update values, then save them together" />
      <View style={styles.grid}>
        <View style={styles.half}>
          <SettingRow label="Work Start Time" icon="play-circle" error={errors.workStartTime}>
            <TextInput
              value={draft.workStartTime}
              onChangeText={(value) => setDraft((current) => ({ ...current, workStartTime: value }))}
              onEndEditing={() => setDraft((current) => ({ ...current, workStartTime: normalizeFlexibleTime(current.workStartTime) }))}
              placeholder="09:00"
              placeholderTextColor={tokens.colors.text.secondary}
              selectionColor={tokens.colors.accent}
              style={[styles.input, { backgroundColor: tokens.colors.background.tertiary, color: tokens.colors.text.primary, borderColor: errors.workStartTime ? tokens.colors.danger : tokens.colors.border }]}
            />
          </SettingRow>
        </View>
        <View style={styles.half}>
          <SettingRow label="Work End Time" icon="stop-circle" error={errors.workEndTime}>
            <TextInput
              value={draft.workEndTime}
              onChangeText={(value) => setDraft((current) => ({ ...current, workEndTime: value }))}
              onEndEditing={() => setDraft((current) => ({ ...current, workEndTime: normalizeFlexibleTime(current.workEndTime) }))}
              placeholder="18:00"
              placeholderTextColor={tokens.colors.text.secondary}
              selectionColor={tokens.colors.accent}
              style={[styles.input, { backgroundColor: tokens.colors.background.tertiary, color: tokens.colors.text.primary, borderColor: errors.workEndTime ? tokens.colors.danger : tokens.colors.border }]}
            />
          </SettingRow>
        </View>
        <View style={styles.half}>
          <SettingRow label="Required Work Hours" icon="briefcase" error={errors.requiredWorkHours}>
            <TextInput
              value={rawValues.requiredWorkHours}
              keyboardType="decimal-pad"
              onChangeText={(value) => {
                setRawValues((current) => ({ ...current, requiredWorkHours: value }));
                setDraft((current) => ({ ...current, requiredWorkHours: Number(value) || 0 }));
              }}
              selectionColor={tokens.colors.accent}
              style={[styles.input, { backgroundColor: tokens.colors.background.tertiary, color: tokens.colors.text.primary, borderColor: errors.requiredWorkHours ? tokens.colors.danger : tokens.colors.border }]}
            />
          </SettingRow>
        </View>
        <View style={styles.half}>
          <SettingRow label="Break Allowance (min)" icon="coffee" error={errors.breakAllowanceMinutes}>
            <TextInput
              value={rawValues.breakAllowanceMinutes}
              keyboardType="number-pad"
              onChangeText={(value) => {
                setRawValues((current) => ({ ...current, breakAllowanceMinutes: value }));
                setDraft((current) => ({ ...current, breakAllowanceMinutes: Number(value) || 0 }));
              }}
              selectionColor={tokens.colors.accent}
              style={[styles.input, { backgroundColor: tokens.colors.background.tertiary, color: tokens.colors.text.primary, borderColor: errors.breakAllowanceMinutes ? tokens.colors.danger : tokens.colors.border }]}
            />
          </SettingRow>
        </View>
        <View style={styles.full}>
          <SettingRow label="Break Warning Threshold (min)" icon="bell" error={errors.breakWarningThresholdMinutes}>
            <TextInput
              value={rawValues.breakWarningThresholdMinutes}
              keyboardType="number-pad"
              onChangeText={(value) => {
                setRawValues((current) => ({ ...current, breakWarningThresholdMinutes: value }));
                setDraft((current) => ({ ...current, breakWarningThresholdMinutes: Number(value) || 0 }));
              }}
              selectionColor={tokens.colors.accent}
              style={[styles.input, { backgroundColor: tokens.colors.background.tertiary, color: tokens.colors.text.primary, borderColor: errors.breakWarningThresholdMinutes ? tokens.colors.danger : tokens.colors.border }]}
            />
          </SettingRow>
        </View>
        <View style={styles.half}>
          <SettingRow label="Annual Casual Leaves" icon="calendar" error={errors.annualCasualLeaveCount}>
            <TextInput
              value={rawValues.annualCasualLeaveCount}
              keyboardType="number-pad"
              onChangeText={(value) => {
                setRawValues((current) => ({ ...current, annualCasualLeaveCount: value }));
                setDraft((current) => ({ ...current, annualCasualLeaveCount: Number(value) || 0 }));
              }}
              selectionColor={tokens.colors.accent}
              style={[styles.input, { backgroundColor: tokens.colors.background.tertiary, color: tokens.colors.text.primary, borderColor: errors.annualCasualLeaveCount ? tokens.colors.danger : tokens.colors.border }]}
            />
          </SettingRow>
        </View>
        <View style={styles.half}>
          <SettingRow label="Annual Sick Leaves" icon="heart" error={errors.annualSickLeaveCount}>
            <TextInput
              value={rawValues.annualSickLeaveCount}
              keyboardType="number-pad"
              onChangeText={(value) => {
                setRawValues((current) => ({ ...current, annualSickLeaveCount: value }));
                setDraft((current) => ({ ...current, annualSickLeaveCount: Number(value) || 0 }));
              }}
              selectionColor={tokens.colors.accent}
              style={[styles.input, { backgroundColor: tokens.colors.background.tertiary, color: tokens.colors.text.primary, borderColor: errors.annualSickLeaveCount ? tokens.colors.danger : tokens.colors.border }]}
            />
          </SettingRow>
        </View>
        <View style={styles.half}>
          <SettingRow label="Casual Carry Over" icon="refresh-cw">
            <Switch
              value={draft.casualLeaveCarryOver}
              onValueChange={(value) => setDraft((current) => ({ ...current, casualLeaveCarryOver: value }))}
            />
          </SettingRow>
        </View>
        <View style={styles.half}>
          <SettingRow label="Sick Carry Over" icon="refresh-cw">
            <Switch
              value={draft.sickLeaveCarryOver}
              onValueChange={(value) => setDraft((current) => ({ ...current, sickLeaveCarryOver: value }))}
            />
          </SettingRow>
        </View>
      </View>

      {hasErrors ? (
        <View style={[styles.validationCard, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.danger }]}>
          <Text style={[styles.validationTitle, { color: tokens.colors.danger }]}>Finish the highlighted fields before saving.</Text>
        </View>
      ) : null}
      {hasLeaveConflict ? (
        <View style={[styles.validationCard, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.warning }]}>
          <Text style={[styles.validationTitle, { color: tokens.colors.warning }]}>
            Annual leave counts are below the leave already used. Casual used {formatLeaveAmount(casualUsed)}, sick used {formatLeaveAmount(sickUsed)}.
          </Text>
        </View>
      ) : null}

      <PunchButton
        label="Save Settings"
        icon="save"
        disabled={!isDirty || hasErrors}
        onPress={() => void saveSettings({
          ...draft,
          workStartTime: normalizeFlexibleTime(draft.workStartTime),
          workEndTime: normalizeFlexibleTime(draft.workEndTime),
        })}
      />

      <View style={styles.full}>
        <SettingRow label="Dark Mode" icon="moon">
          <Switch
            value={draft.darkMode}
            onValueChange={(value) => {
              setDraft((current) => ({ ...current, darkMode: value }));
              void updateSetting("darkMode", value);
            }}
          />
        </SettingRow>
      </View>

      <SectionHeader
        icon="info"
        title="Info"
        subtitle="Stored locally on this device"
        onIconPress={handleInfoIconTap}
      />
      <View style={[styles.infoCard, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}>
        <Text style={{ color: tokens.colors.text.primary, fontWeight: "600" }}>Version 1.0.0</Text>
        <Text style={{ color: infoTextColor }}>All data stays on this device.</Text>
        <Text style={[styles.infoHeading, { color: tokens.colors.text.primary }]}>Quick Notes</Text>
        <Text style={{ color: infoTextColor }}>Swipe outside the calendar to switch between Calendar and Report.</Text>
        <Text style={{ color: infoTextColor }}>Tap the top date or month label to jump directly.</Text>
        <Text style={{ color: infoTextColor }}>Leave types are casual, sick, half day (morning or afternoon off), normal paid leave, and LOP.</Text>
        <Text style={{ color: infoTextColor }}>Half days count in summaries only after a session is logged; unlogged half days show an HD! reminder on the calendar.</Text>
        <Text style={{ color: infoTextColor }}>Leave Indicator shows remaining leaves for the current month and taken leaves for previous months.</Text>
        <Text style={{ color: infoTextColor }}>Carry Over keeps unused casual or sick leaves moving to the next month within the same year.</Text>
        <Text style={{ color: infoTextColor }}>If leave used goes above the annual counts, the app shows a warning to resolve it.</Text>
        <Text style={{ color: infoTextColor }}>Only the primary session affects month balance.</Text>
        <Text style={{ color: infoTextColor }}>No Primary means attention required.</Text>
        <Text style={{ color: infoTextColor }}>Work settings apply after you save them.</Text>
      </View>

      <DataTransferModal
        visible={dataTransferVisible}
        onClose={() => setDataTransferVisible(false)}
        onExport={() => void handleGenerateExport()}
        onImport={handleImportJson}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 11,
    gap: 5,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  input: {
    borderRadius: 10,
    minHeight: 38,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  errorText: {
    fontSize: 12,
    lineHeight: 16,
  },
  validationCard: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  validationTitle: {
    fontSize: 13,
    fontWeight: "600",
  },
  infoCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 11,
    gap: 3,
  },
  infoHeading: {
    marginTop: 6,
    fontWeight: "700",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "space-between",
  },
  half: {
    width: "48.5%",
  },
  full: {
    width: "100%",
  },
});
