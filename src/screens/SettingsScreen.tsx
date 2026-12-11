import { useEffect, useMemo, useState } from "react";
import { Alert, PixelRatio, Platform, ScrollView, StyleSheet, Switch, Text, View, useWindowDimensions } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { ListRow } from "@/components/ListRow";
import { NumberStepper } from "@/components/NumberStepper";
import { Screen } from "@/components/Screen";
import { Section } from "@/components/Section";
import { SegmentedControl } from "@/components/SegmentedControl";
import { TimeField } from "@/components/TimeField";
import { ThemeMode, useAppContext } from "@/context/AppContext";
import { exportAppData, importAppData } from "@/db/appData";
import { useSettings } from "@/hooks/useSettings";
import { DataTransferModal } from "@/modals/DataTransferModal";
import { useScreenHorizontalPadding, useThemeTokens } from "@/theme";
import { Settings } from "@/types";
import { formatLeaveAmount } from "@/utils/leaveUtils";

type ThemeLabel = "System" | "Light" | "Dark";

const THEME_MODE_TO_LABEL: Record<ThemeMode, ThemeLabel> = {
  system: "System",
  light: "Light",
  dark: "Dark",
};

const LABEL_TO_THEME_MODE: Record<ThemeLabel, ThemeMode> = {
  System: "system",
  Light: "light",
  Dark: "dark",
};

function isValidTime(value: string) {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(value);
}

function toTimeMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const raw = String(value ?? "");
  const str = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsvFromAppData(rawJson: string): string {
  const parsed = JSON.parse(rawJson) as {
    sessions?: Array<{
      date: string;
      punchIn: string | null;
      punchOut: string | null;
      isManual: boolean;
      isAutoOut: boolean;
      isPrimary: boolean;
      breaks: Array<{ breakIn: string; breakOut: string | null }>;
    }>;
    paidLeaveDates?: Array<{ date: string; leaveType: string }>;
    dayNotes?: Array<{ date: string; note: string }>;
  };

  const rows: string[] = [
    ["Record type", "Date", "Start", "End", "Primary", "Manual", "Auto out", "Breaks", "Leave type", "Note"]
      .map(escapeCsvCell)
      .join(","),
  ];

  for (const session of parsed.sessions ?? []) {
    const breaksText = session.breaks
      .map((b) => `${b.breakIn.slice(11, 16)}-${b.breakOut ? b.breakOut.slice(11, 16) : "Live"}`)
      .join("; ");
    rows.push(
      [
        "session",
        session.date,
        session.punchIn ? session.punchIn.slice(11, 16) : "",
        session.punchOut ? session.punchOut.slice(11, 16) : "",
        session.isPrimary,
        session.isManual,
        session.isAutoOut,
        breaksText,
        "",
        "",
      ]
        .map(escapeCsvCell)
        .join(","),
    );
  }

  for (const leave of parsed.paidLeaveDates ?? []) {
    rows.push(["leave", leave.date, "", "", "", "", "", "", leave.leaveType, ""].map(escapeCsvCell).join(","));
  }

  for (const note of parsed.dayNotes ?? []) {
    rows.push(["note", note.date, "", "", "", "", "", "", "", note.note].map(escapeCsvCell).join(","));
  }

  return rows.join("\n");
}

function SettingsFieldRow({
  label,
  error,
  showDivider = true,
  children,
}: {
  label: string;
  error?: string;
  showDivider?: boolean;
  children: React.ReactNode;
}) {
  const tokens = useThemeTokens();

  return (
    <View>
      <View
        style={[
          styles.fieldRow,
          {
            minHeight: 56,
            paddingHorizontal: tokens.spacing.lg,
            paddingVertical: tokens.spacing.sm,
            gap: tokens.spacing.xs,
          },
        ]}
      >
        <View style={[styles.fieldTop, { gap: tokens.spacing.sm }]}>
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[tokens.typography.bodyMedium, styles.fieldLabel, { color: tokens.colors.ink }]}
          >
            {label}
          </Text>
          {children}
        </View>
        {error ? (
          <Text style={[tokens.typography.secondary, { color: tokens.colors.danger }]}>{error}</Text>
        ) : null}
      </View>
      {showDivider ? (
        <View style={[styles.divider, { backgroundColor: tokens.colors.line, marginLeft: tokens.spacing.lg }]} />
      ) : null}
    </View>
  );
}

const POLICY_KEYS: Array<keyof Omit<Settings, "darkMode">> = [
  "workStartTime",
  "workEndTime",
  "requiredWorkHours",
  "breakAllowanceMinutes",
  "breakWarningThresholdMinutes",
  "annualCasualLeaveCount",
  "annualSickLeaveCount",
  "casualLeaveCarryOver",
  "sickLeaveCarryOver",
];

export function SettingsScreen() {
  const { settings, saveSettings } = useSettings();
  const { state, setThemeMode, pushToast, refreshAll } = useAppContext();
  const tokens = useThemeTokens();
  const horizontalPadding = useScreenHorizontalPadding();
  const { width } = useWindowDimensions();
  const fontScale = PixelRatio.getFontScale();
  const isStackedTheme = width < tokens.sizes.narrowBreakpoint || fontScale > 1.25;
  const isNarrow320 = width < 350 || fontScale > 1.2;
  const isMedium360 = width < 395;

  const scheduleLabels = {
    requiredHours: isNarrow320 ? "Daily hours" : "Required hours",
    breakAllowance: isNarrow320
      ? "Break (min)"
      : isMedium360
        ? "Break limit (min)"
        : "Break allowance (min)",
    breakWarning: isNarrow320
      ? "Warn (min)"
      : isMedium360
        ? "Warning (min)"
        : "Break warning (min)",
    casualLeave: isNarrow320 ? "Casual days" : isMedium360 ? "Casual leave" : "Casual leave (days)",
    sickLeave: isNarrow320 ? "Sick days" : isMedium360 ? "Sick leave" : "Sick leave (days)",
  };

  const [infoTapCount, setInfoTapCount] = useState(0);
  const [dataTransferVisible, setDataTransferVisible] = useState(false);
  const [privacyVisible, setPrivacyVisible] = useState(false);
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

  const dirtyCount = useMemo(
    () => POLICY_KEYS.filter((key) => draft[key] !== settings[key]).length,
    [draft, settings],
  );
  const isDirty = dirtyCount > 0;

  const errors: Record<string, string> = {};
  if (!isValidTime(draft.workStartTime)) {
    errors.workStartTime = "Select a valid start time.";
  }
  if (!isValidTime(draft.workEndTime)) {
    errors.workEndTime = "Select a valid end time.";
  } else if (
    isValidTime(draft.workStartTime) &&
    toTimeMinutes(draft.workEndTime) <= toTimeMinutes(draft.workStartTime)
  ) {
    errors.workEndTime = "End time must be later than start time.";
  }
  if (!rawValues.requiredWorkHours.trim() || !(draft.requiredWorkHours > 0)) {
    errors.requiredWorkHours = "Must be greater than 0 hours.";
  }
  if (!rawValues.breakAllowanceMinutes.trim() || draft.breakAllowanceMinutes < 0) {
    errors.breakAllowanceMinutes = "Cannot be negative.";
  }
  if (!rawValues.breakWarningThresholdMinutes.trim() || draft.breakWarningThresholdMinutes < 0) {
    errors.breakWarningThresholdMinutes = "Cannot be negative.";
  } else if (draft.breakWarningThresholdMinutes > draft.breakAllowanceMinutes) {
    errors.breakWarningThresholdMinutes = "Cannot exceed break allowance.";
  }
  if (!rawValues.annualCasualLeaveCount.trim() || draft.annualCasualLeaveCount < 0) {
    errors.annualCasualLeaveCount = "Cannot be negative.";
  }
  if (!rawValues.annualSickLeaveCount.trim() || draft.annualSickLeaveCount < 0) {
    errors.annualSickLeaveCount = "Cannot be negative.";
  }

  const hasErrors = Object.keys(errors).length > 0;
  const casualUsed = state.reportSummary?.casualLeaveUsed ?? 0;
  const sickUsed = state.reportSummary?.sickLeaveUsed ?? 0;
  const hasLeaveConflict = draft.annualCasualLeaveCount < casualUsed || draft.annualSickLeaveCount < sickUsed;

  const handleSave = () => {
    if (hasErrors) {
      pushToast("warning", "Fix the highlighted fields before saving.");
      return;
    }
    void saveSettings({
      workStartTime: draft.workStartTime,
      workEndTime: draft.workEndTime,
      requiredWorkHours: draft.requiredWorkHours,
      breakAllowanceMinutes: draft.breakAllowanceMinutes,
      breakWarningThresholdMinutes: draft.breakWarningThresholdMinutes,
      annualCasualLeaveCount: draft.annualCasualLeaveCount,
      annualSickLeaveCount: draft.annualSickLeaveCount,
      casualLeaveCarryOver: draft.casualLeaveCarryOver,
      sickLeaveCarryOver: draft.sickLeaveCarryOver,
    });
  };

  const handleDiscard = () => {
    setDraft(settings);
    setRawValues({
      requiredWorkHours: String(settings.requiredWorkHours),
      breakAllowanceMinutes: String(settings.breakAllowanceMinutes),
      breakWarningThresholdMinutes: String(settings.breakWarningThresholdMinutes),
      annualCasualLeaveCount: String(settings.annualCasualLeaveCount),
      annualSickLeaveCount: String(settings.annualSickLeaveCount),
    });
  };

  const handleVersionTap = () => {
    const nextCount = infoTapCount + 1;
    if (nextCount >= 5) {
      setInfoTapCount(0);
      setDataTransferVisible(true);
      return;
    }
    setInfoTapCount(nextCount);
  };

  const triggerWebDownload = (filename: string, content: string, mimeType: string) => {
    if (typeof document === "undefined") {
      return;
    }
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = async () => {
    try {
      const rawJson = await exportAppData();
      const csv = buildCsvFromAppData(rawJson);
      if (Platform.OS === "web") {
        triggerWebDownload("lock-in-export.csv", csv, "text/csv;charset=utf-8");
        pushToast("success", "CSV export downloaded.");
        return;
      }
      const fileUri = `${FileSystem.documentDirectory ?? FileSystem.cacheDirectory}lock-in-export.csv`;
      await FileSystem.writeAsStringAsync(fileUri, csv);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: "text/csv",
          dialogTitle: "Export Lock-In data (CSV)",
          UTI: "public.comma-separated-values-text",
        });
      }
      pushToast("success", "CSV export ready.");
    } catch (error) {
      pushToast("error", error instanceof Error ? error.message : "Could not export CSV.");
    }
  };

  const handleExportJson = async () => {
    try {
      const exportValue = await exportAppData();
      if (Platform.OS === "web") {
        triggerWebDownload("lock-in-backup.json", exportValue, "application/json");
        pushToast("success", "JSON backup downloaded.");
        return;
      }
      const fileUri = `${FileSystem.documentDirectory ?? FileSystem.cacheDirectory}lock-in-backup.json`;
      await FileSystem.writeAsStringAsync(fileUri, exportValue);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: "application/json",
          dialogTitle: "Export Lock-In backup",
          UTI: "public.json",
        });
      }
      pushToast("success", "JSON backup created.");
    } catch (error) {
      pushToast("error", error instanceof Error ? error.message : "Could not export backup.");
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
      pushToast("success", mode === "replace" ? "Backup restored." : "Backup merged.");
      setDataTransferVisible(false);
    } catch (error) {
      pushToast("error", error instanceof Error ? error.message : "Could not import JSON file.");
    }
  };

  const handleImportJson = (forcedMode?: "merge" | "replace") => {
    if (forcedMode) {
      if (forcedMode === "replace" && Platform.OS === "web" && typeof window !== "undefined") {
        if (!window.confirm("Replace all existing app data with this backup? This cannot be undone.")) {
          return;
        }
      }
      void importFromJsonFile(forcedMode);
      return;
    }
    if (Platform.OS === "web" && typeof window !== "undefined") {
      void importFromJsonFile("merge");
      return;
    }
    Alert.alert(
      "Import backup",
      "Merge this backup into your current records, or replace all data?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Merge", onPress: () => void importFromJsonFile("merge") },
        { text: "Replace", style: "destructive", onPress: () => void importFromJsonFile("replace") },
      ],
    );
  };

  const switchTrack = { false: tokens.colors.lineStrong, true: tokens.colors.brand };
  const switchThumb = tokens.colors.surface;

  return (
    <Screen title="Settings" scroll={false}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: horizontalPadding,
          paddingTop: tokens.spacing.lg,
          paddingBottom: isDirty ? tokens.spacing["3xl"] * 2 : tokens.spacing.xl,
          gap: tokens.spacing.sectionGap,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Section eyebrow="Work schedule" card>
          <SettingsFieldRow label="Work start" error={errors.workStartTime}>
            <TimeField
              label="Work start"
              variant="inline"
              valueFormat="24h"
              value={draft.workStartTime}
              onChange={(next) => setDraft((current) => ({ ...current, workStartTime: next }))}
            />
          </SettingsFieldRow>

          <SettingsFieldRow label="Work end" error={errors.workEndTime}>
            <TimeField
              label="Work end"
              variant="inline"
              valueFormat="24h"
              value={draft.workEndTime}
              onChange={(next) => setDraft((current) => ({ ...current, workEndTime: next }))}
            />
          </SettingsFieldRow>

          <SettingsFieldRow label={scheduleLabels.requiredHours} error={errors.requiredWorkHours}>
            <NumberStepper
              label="Required hours"
              decimal
              step={0.5}
              min={0.5}
              max={24}
              numericValue={draft.requiredWorkHours}
              valueText={rawValues.requiredWorkHours}
              hasError={Boolean(errors.requiredWorkHours)}
              onChangeText={(value) => {
                setRawValues((current) => ({ ...current, requiredWorkHours: value }));
                setDraft((current) => ({ ...current, requiredWorkHours: Number(value) || 0 }));
              }}
              onStep={(next) => {
                setRawValues((current) => ({ ...current, requiredWorkHours: String(next) }));
                setDraft((current) => ({ ...current, requiredWorkHours: next }));
              }}
            />
          </SettingsFieldRow>

          <SettingsFieldRow
            label={scheduleLabels.breakAllowance}
            error={errors.breakAllowanceMinutes}
          >
            <NumberStepper
              label="Break allowance minutes"
              step={5}
              min={0}
              max={480}
              numericValue={draft.breakAllowanceMinutes}
              valueText={rawValues.breakAllowanceMinutes}
              hasError={Boolean(errors.breakAllowanceMinutes)}
              onChangeText={(value) => {
                setRawValues((current) => ({ ...current, breakAllowanceMinutes: value }));
                setDraft((current) => ({ ...current, breakAllowanceMinutes: Number(value) || 0 }));
              }}
              onStep={(next) => {
                setRawValues((current) => ({ ...current, breakAllowanceMinutes: String(next) }));
                setDraft((current) => ({ ...current, breakAllowanceMinutes: next }));
              }}
            />
          </SettingsFieldRow>

          <SettingsFieldRow
            label={scheduleLabels.breakWarning}
            error={errors.breakWarningThresholdMinutes}
            showDivider={false}
          >
            <NumberStepper
              label="Break warning minutes"
              step={1}
              min={0}
              max={draft.breakAllowanceMinutes}
              numericValue={draft.breakWarningThresholdMinutes}
              valueText={rawValues.breakWarningThresholdMinutes}
              hasError={Boolean(errors.breakWarningThresholdMinutes)}
              onChangeText={(value) => {
                setRawValues((current) => ({ ...current, breakWarningThresholdMinutes: value }));
                setDraft((current) => ({ ...current, breakWarningThresholdMinutes: Number(value) || 0 }));
              }}
              onStep={(next) => {
                setRawValues((current) => ({ ...current, breakWarningThresholdMinutes: String(next) }));
                setDraft((current) => ({ ...current, breakWarningThresholdMinutes: next }));
              }}
            />
          </SettingsFieldRow>
        </Section>

        <View style={{ gap: tokens.spacing.sm }}>
          <Section eyebrow="Leave policy" card>
            <SettingsFieldRow
              label={scheduleLabels.casualLeave}
              error={errors.annualCasualLeaveCount}
            >
              <NumberStepper
                label="Annual casual leave"
                step={1}
                min={0}
                max={365}
                numericValue={draft.annualCasualLeaveCount}
                valueText={rawValues.annualCasualLeaveCount}
                hasError={Boolean(errors.annualCasualLeaveCount)}
                onChangeText={(value) => {
                  setRawValues((current) => ({ ...current, annualCasualLeaveCount: value }));
                  setDraft((current) => ({ ...current, annualCasualLeaveCount: Number(value) || 0 }));
                }}
                onStep={(next) => {
                  setRawValues((current) => ({ ...current, annualCasualLeaveCount: String(next) }));
                  setDraft((current) => ({ ...current, annualCasualLeaveCount: next }));
                }}
              />
            </SettingsFieldRow>

            <SettingsFieldRow
              label={scheduleLabels.sickLeave}
              error={errors.annualSickLeaveCount}
            >
              <NumberStepper
                label="Annual sick leave"
                step={1}
                min={0}
                max={365}
                numericValue={draft.annualSickLeaveCount}
                valueText={rawValues.annualSickLeaveCount}
                hasError={Boolean(errors.annualSickLeaveCount)}
                onChangeText={(value) => {
                  setRawValues((current) => ({ ...current, annualSickLeaveCount: value }));
                  setDraft((current) => ({ ...current, annualSickLeaveCount: Number(value) || 0 }));
                }}
                onStep={(next) => {
                  setRawValues((current) => ({ ...current, annualSickLeaveCount: String(next) }));
                  setDraft((current) => ({ ...current, annualSickLeaveCount: next }));
                }}
              />
            </SettingsFieldRow>

            <SettingsFieldRow label="Casual carry-over">
              <View style={styles.switchHitArea}>
                <Switch
                  accessibilityRole="switch"
                  accessibilityLabel="Casual carry-over"
                  accessibilityState={{ checked: draft.casualLeaveCarryOver }}
                  value={draft.casualLeaveCarryOver}
                  trackColor={switchTrack}
                  thumbColor={switchThumb}
                  onValueChange={(value) => setDraft((current) => ({ ...current, casualLeaveCarryOver: value }))}
                />
              </View>
            </SettingsFieldRow>

            <SettingsFieldRow label="Sick carry-over" showDivider={false}>
              <View style={styles.switchHitArea}>
                <Switch
                  accessibilityRole="switch"
                  accessibilityLabel="Sick carry-over"
                  accessibilityState={{ checked: draft.sickLeaveCarryOver }}
                  value={draft.sickLeaveCarryOver}
                  trackColor={switchTrack}
                  thumbColor={switchThumb}
                  onValueChange={(value) => setDraft((current) => ({ ...current, sickLeaveCarryOver: value }))}
                />
              </View>
            </SettingsFieldRow>
          </Section>

          {hasLeaveConflict ? (
            <Text style={[tokens.typography.secondary, { color: tokens.colors.accentAmber }]}>
              Annual leave allowance is below used leave ({formatLeaveAmount(casualUsed)} casual, {formatLeaveAmount(sickUsed)} sick).
            </Text>
          ) : null}
        </View>

        <Section eyebrow="Appearance" card>
          <View
            style={[
              styles.themeRow,
              isStackedTheme ? styles.themeRowStacked : null,
              {
                paddingHorizontal: tokens.spacing.lg,
                paddingVertical: tokens.spacing.md,
                gap: tokens.spacing.sm,
              },
            ]}
          >
            <Text numberOfLines={1} style={[tokens.typography.bodyMedium, { color: tokens.colors.ink }]}>
              Theme
            </Text>
            <View style={isStackedTheme ? styles.themeControlFull : styles.themeControlInline}>
              <SegmentedControl
                compact
                options={["System", "Light", "Dark"]}
                value={THEME_MODE_TO_LABEL[state.themeMode]}
                onChange={(label) => void setThemeMode(LABEL_TO_THEME_MODE[label])}
              />
            </View>
          </View>
        </Section>

        <Section eyebrow="Data & about" card>
          <ListRow
            title="Storage"
            subtitle="Stored on this device only"
            showDivider
            dividerInset={tokens.spacing.lg}
          />
          <ListRow
            title="Export data (CSV)"
            leadingIcon="download-outline"
            chevron
            showDivider
            dividerInset={tokens.spacing.lg}
            onPress={() => void handleExportCsv()}
          />
          <ListRow
            title="Privacy"
            leadingIcon="information-outline"
            chevron
            showDivider
            dividerInset={tokens.spacing.lg}
            onPress={() => setPrivacyVisible(true)}
          />
          <ListRow
            title="Version"
            trailingSubtext="1.0.0"
            showDivider={false}
            onPress={handleVersionTap}
            accessibilityLabel="Version 1.0.0"
          />
        </Section>
      </ScrollView>

      {isDirty ? (
        <View
          style={[
            styles.stickyBar,
            tokens.elevation.shadow,
            {
              backgroundColor: tokens.colors.surface,
              borderTopColor: tokens.colors.line,
              paddingHorizontal: horizontalPadding,
              paddingTop: tokens.spacing.md,
              paddingBottom: tokens.spacing.md,
              gap: tokens.spacing.sm,
            },
          ]}
        >
          <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
            {dirtyCount} unsaved {dirtyCount === 1 ? "change" : "changes"}
          </Text>
          <View style={[styles.stickyActions, { gap: tokens.spacing.sm }]}>
            <Button label="Discard" variant="ghost" onPress={handleDiscard} />
            <Button label="Save changes" variant="primary" flex onPress={handleSave} />
          </View>
        </View>
      ) : null}

      <BottomSheet visible={privacyVisible} onClose={() => setPrivacyVisible(false)}>
        <View style={{ gap: tokens.spacing.md }}>
          <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>Privacy</Text>
          <Text style={[tokens.typography.body, { color: tokens.colors.inkMuted }]}>
            All shifts, breaks, leave records, and notes are stored on this device only. Lock-In works offline with no accounts, analytics, or cloud sync.
          </Text>
          <Button label="Done" variant="secondary" fullWidth onPress={() => setPrivacyVisible(false)} />
        </View>
      </BottomSheet>

      <DataTransferModal
        visible={dataTransferVisible}
        onClose={() => setDataTransferVisible(false)}
        onExport={() => void handleExportJson()}
        onImport={handleImportJson}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  fieldRow: {
    justifyContent: "center",
  },
  fieldTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  fieldLabel: {
    flex: 1,
  },
  divider: {
    height: 1,
  },
  switchHitArea: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  themeRow: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  themeRowStacked: {
    flexDirection: "column",
    alignItems: "stretch",
  },
  themeControlInline: {
    width: 212,
  },
  themeControlFull: {
    width: "100%",
  },
  stickyBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
  },
  stickyActions: {
    flexDirection: "row",
    alignItems: "center",
  },
});
