import { Feather } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Switch, Text, TextInput, View } from "react-native";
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
  const darkMode = state.settings.darkMode;

  return (
    <View
      style={[
        styles.row,
        {
          backgroundColor: darkMode ? tokens.colors.surfaceLow : tokens.colors.surfaceLowest,
          borderColor: error ? tokens.colors.danger : tokens.colors.outlineVariant,
          borderRadius: tokens.radius.card,
        },
      ]}
    >
      <View style={styles.labelRow}>
        <Feather name={icon} size={14} color={tokens.colors.outline} />
        <Text style={[tokens.typography.badge, { color: tokens.colors.outline, flex: 1 }]} numberOfLines={1}>
          {label}
        </Text>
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
  const darkMode = state.settings.darkMode;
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

  useEffect(() => {
    setDraft(settings);
    setRawValues({
      requiredWorkHours: String(settings.requiredWorkHours),
      breakAllowanceMinutes: String(settings.breakAllowanceMinutes),
      breakWarningThresholdMinutes: String(settings.breakWarningThresholdMinutes),
      annualCasualLeaveCount: String(settings.annualCasualLeaveCount),
      annualSickLeaveCount: String(settings.annualSickLeaveCount),
    });
  }, [settings]);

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
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: "application/json",
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (picked.canceled || !picked.assets?.[0]?.uri) {
        return;
      }

      const raw = await FileSystem.readAsStringAsync(picked.assets[0].uri);
      await importAppData(raw, mode);
      await refreshAll();
      pushToast("success", mode === "replace" ? "JSON backup restored." : "JSON backup merged.");
      setDataTransferVisible(false);
    } catch (error) {
      pushToast("error", error instanceof Error ? error.message : "Could not import JSON file.");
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

  const cardBg = darkMode ? tokens.colors.surfaceLow : tokens.colors.surfaceLowest;
  const inputBg = darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow;
  const switchTrack = { false: tokens.colors.surfaceHigh, true: tokens.colors.primary };

  return (
    <Screen title="Settings" contentStyle={styles.screenContent}>
      <SectionHeader
        icon="briefcase"
        title="Work Setup"
        subtitle="Shift schedule, break limits, and annual leave"
      />

      <View style={styles.grid}>
        <View style={styles.half}>
          <SettingRow label="Work Start" icon="play-circle" error={errors.workStartTime}>
            <TextInput
              value={draft.workStartTime}
              onChangeText={(value) => setDraft((current) => ({ ...current, workStartTime: value }))}
              onEndEditing={() => setDraft((current) => ({ ...current, workStartTime: normalizeFlexibleTime(current.workStartTime) }))}
              placeholder="09:00"
              placeholderTextColor={tokens.colors.outline}
              selectionColor={tokens.colors.primary}
              style={[
                styles.input,
                tokens.typography.monoMd,
                {
                  backgroundColor: inputBg,
                  color: tokens.colors.onSurface,
                  borderColor: errors.workStartTime ? tokens.colors.danger : tokens.colors.outlineVariant,
                  borderRadius: tokens.radius.input,
                },
              ]}
            />
          </SettingRow>
        </View>

        <View style={styles.half}>
          <SettingRow label="Work End" icon="stop-circle" error={errors.workEndTime}>
            <TextInput
              value={draft.workEndTime}
              onChangeText={(value) => setDraft((current) => ({ ...current, workEndTime: value }))}
              onEndEditing={() => setDraft((current) => ({ ...current, workEndTime: normalizeFlexibleTime(current.workEndTime) }))}
              placeholder="18:00"
              placeholderTextColor={tokens.colors.outline}
              selectionColor={tokens.colors.primary}
              style={[
                styles.input,
                tokens.typography.monoMd,
                {
                  backgroundColor: inputBg,
                  color: tokens.colors.onSurface,
                  borderColor: errors.workEndTime ? tokens.colors.danger : tokens.colors.outlineVariant,
                  borderRadius: tokens.radius.input,
                },
              ]}
            />
          </SettingRow>
        </View>

        <View style={styles.half}>
          <SettingRow label="Required Hours" icon="briefcase" error={errors.requiredWorkHours}>
            <TextInput
              value={rawValues.requiredWorkHours}
              keyboardType="decimal-pad"
              onChangeText={(value) => {
                setRawValues((current) => ({ ...current, requiredWorkHours: value }));
                setDraft((current) => ({ ...current, requiredWorkHours: Number(value) || 0 }));
              }}
              selectionColor={tokens.colors.primary}
              style={[
                styles.input,
                tokens.typography.monoMd,
                {
                  backgroundColor: inputBg,
                  color: tokens.colors.onSurface,
                  borderColor: errors.requiredWorkHours ? tokens.colors.danger : tokens.colors.outlineVariant,
                  borderRadius: tokens.radius.input,
                },
              ]}
            />
          </SettingRow>
        </View>

        <View style={styles.half}>
          <SettingRow label="Break Allowance (m)" icon="coffee" error={errors.breakAllowanceMinutes}>
            <TextInput
              value={rawValues.breakAllowanceMinutes}
              keyboardType="number-pad"
              onChangeText={(value) => {
                setRawValues((current) => ({ ...current, breakAllowanceMinutes: value }));
                setDraft((current) => ({ ...current, breakAllowanceMinutes: Number(value) || 0 }));
              }}
              selectionColor={tokens.colors.primary}
              style={[
                styles.input,
                tokens.typography.monoMd,
                {
                  backgroundColor: inputBg,
                  color: tokens.colors.onSurface,
                  borderColor: errors.breakAllowanceMinutes ? tokens.colors.danger : tokens.colors.outlineVariant,
                  borderRadius: tokens.radius.input,
                },
              ]}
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
              selectionColor={tokens.colors.primary}
              style={[
                styles.input,
                tokens.typography.monoMd,
                {
                  backgroundColor: inputBg,
                  color: tokens.colors.onSurface,
                  borderColor: errors.breakWarningThresholdMinutes ? tokens.colors.danger : tokens.colors.outlineVariant,
                  borderRadius: tokens.radius.input,
                },
              ]}
            />
          </SettingRow>
        </View>

        <View style={styles.half}>
          <SettingRow label="Casual Leaves / yr" icon="calendar" error={errors.annualCasualLeaveCount}>
            <TextInput
              value={rawValues.annualCasualLeaveCount}
              keyboardType="number-pad"
              onChangeText={(value) => {
                setRawValues((current) => ({ ...current, annualCasualLeaveCount: value }));
                setDraft((current) => ({ ...current, annualCasualLeaveCount: Number(value) || 0 }));
              }}
              selectionColor={tokens.colors.primary}
              style={[
                styles.input,
                tokens.typography.monoMd,
                {
                  backgroundColor: inputBg,
                  color: tokens.colors.onSurface,
                  borderColor: errors.annualCasualLeaveCount ? tokens.colors.danger : tokens.colors.outlineVariant,
                  borderRadius: tokens.radius.input,
                },
              ]}
            />
          </SettingRow>
        </View>

        <View style={styles.half}>
          <SettingRow label="Sick Leaves / yr" icon="heart" error={errors.annualSickLeaveCount}>
            <TextInput
              value={rawValues.annualSickLeaveCount}
              keyboardType="number-pad"
              onChangeText={(value) => {
                setRawValues((current) => ({ ...current, annualSickLeaveCount: value }));
                setDraft((current) => ({ ...current, annualSickLeaveCount: Number(value) || 0 }));
              }}
              selectionColor={tokens.colors.primary}
              style={[
                styles.input,
                tokens.typography.monoMd,
                {
                  backgroundColor: inputBg,
                  color: tokens.colors.onSurface,
                  borderColor: errors.annualSickLeaveCount ? tokens.colors.danger : tokens.colors.outlineVariant,
                  borderRadius: tokens.radius.input,
                },
              ]}
            />
          </SettingRow>
        </View>
      </View>

      <View
        style={[
          styles.groupedCard,
          {
            backgroundColor: cardBg,
            borderColor: tokens.colors.outlineVariant,
            borderRadius: tokens.radius.card,
          },
        ]}
      >
        <View style={styles.toggleRow}>
          <Text style={[tokens.typography.body, { color: tokens.colors.onSurface }]}>Casual Carry Over</Text>
          <Switch
            value={draft.casualLeaveCarryOver}
            trackColor={switchTrack}
            thumbColor={draft.casualLeaveCarryOver ? tokens.colors.onPrimary : tokens.colors.outline}
            onValueChange={(value) => setDraft((current) => ({ ...current, casualLeaveCarryOver: value }))}
          />
        </View>
        <View style={[styles.divider, { backgroundColor: tokens.colors.outlineVariant }]} />
        <View style={styles.toggleRow}>
          <Text style={[tokens.typography.body, { color: tokens.colors.onSurface }]}>Sick Carry Over</Text>
          <Switch
            value={draft.sickLeaveCarryOver}
            trackColor={switchTrack}
            thumbColor={draft.sickLeaveCarryOver ? tokens.colors.onPrimary : tokens.colors.outline}
            onValueChange={(value) => setDraft((current) => ({ ...current, sickLeaveCarryOver: value }))}
          />
        </View>
      </View>

      {hasErrors ? (
        <View
          style={[
            styles.validationCard,
            {
              backgroundColor: tokens.colors.errorContainer,
              borderColor: tokens.colors.danger,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          <Text style={[tokens.typography.badge, { color: tokens.colors.onErrorContainer, fontSize: 13 }]}>
            Finish the highlighted fields before saving.
          </Text>
        </View>
      ) : null}

      {hasLeaveConflict ? (
        <View
          style={[
            styles.validationCard,
            {
              backgroundColor: tokens.colors.warningContainer,
              borderColor: tokens.colors.warning,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          <Text style={[tokens.typography.badge, { color: tokens.colors.onWarningContainer, fontSize: 13 }]}>
            Annual leave counts are below the leave already used. Casual used {formatLeaveAmount(casualUsed)}, sick used {formatLeaveAmount(sickUsed)}.
          </Text>
        </View>
      ) : null}

      <PunchButton
        label="Save Settings"
        icon="save"
        disabled={!isDirty || hasErrors}
        onPress={() =>
          void saveSettings({
            ...draft,
            workStartTime: normalizeFlexibleTime(draft.workStartTime),
            workEndTime: normalizeFlexibleTime(draft.workEndTime),
          })
        }
      />

      <View style={styles.appearanceWrap}>
        <Text style={[tokens.typography.sectionHeading, { color: tokens.colors.onSurface }]}>Appearance</Text>
        <View
          style={[
            styles.groupedCard,
            styles.toggleRow,
            {
              backgroundColor: cardBg,
              borderColor: tokens.colors.outlineVariant,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          <View style={styles.appearanceCopy}>
            <Text style={[tokens.typography.body, { color: tokens.colors.onSurface }]}>Dark Mode</Text>
            <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
              Applies immediately across all tabs
            </Text>
          </View>
          <Switch
            value={draft.darkMode}
            trackColor={switchTrack}
            thumbColor={draft.darkMode ? tokens.colors.onPrimary : tokens.colors.outline}
            onValueChange={(value) => {
              setDraft((current) => ({ ...current, darkMode: value }));
              void updateSetting("darkMode", value);
            }}
          />
        </View>
      </View>

      <View
        style={[
          styles.infoCard,
          {
            backgroundColor: cardBg,
            borderColor: tokens.colors.outlineVariant,
            borderRadius: tokens.radius.card,
          },
        ]}
      >
        <View style={styles.infoHeader}>
          <Pressable onPress={handleInfoIconTap} style={styles.infoTitleWrap}>
            <Feather name="info" size={18} color={tokens.colors.primary} />
            <Text style={[tokens.typography.sectionHeading, { color: tokens.colors.onSurface }]}>
              About Lock-In
            </Text>
          </Pressable>
          <Text style={[tokens.typography.monoSm, { color: tokens.colors.outline }]}>v1.0.0</Text>
        </View>

        <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
          All attendance, break, and leave records stay 100% offline in local SQLite storage. Tap Info 5 times to open JSON Export/Import.
        </Text>

        <View style={[styles.divider, { backgroundColor: tokens.colors.outlineVariant }]} />

        <Text style={[tokens.typography.badge, { color: tokens.colors.onSurface }]}>Quick Notes</Text>
        <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
          Swipe to switch between Calendar and Report, and tap the top month/date label to jump directly.
        </Text>
        <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
          Leave types include casual, sick, half day, normal paid leave, and LOP. Carry Over moves unused leaves within the same year.
        </Text>
        <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
          Only the primary session affects month balance; No Primary flags days needing attention.
        </Text>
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
  screenContent: {
    paddingBottom: 32,
  },
  row: {
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  input: {
    minHeight: 38,
    paddingHorizontal: 10,
    borderWidth: 1,
  },
  errorText: {
    fontSize: 12,
    lineHeight: 16,
  },
  groupedCard: {
    borderWidth: 1,
    overflow: "hidden",
  },
  toggleRow: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  divider: {
    height: 1,
  },
  validationCard: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  appearanceWrap: {
    gap: 8,
  },
  appearanceCopy: {
    flex: 1,
    gap: 2,
  },
  infoCard: {
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  infoHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  infoTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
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
