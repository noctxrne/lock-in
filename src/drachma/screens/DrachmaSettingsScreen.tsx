import { useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { AppIcon } from "@/components/AppIcon";
import { Button } from "@/components/Button";
import { ListRow } from "@/components/ListRow";
import { Screen } from "@/components/Screen";
import { Section } from "@/components/Section";
import { SegmentedControl } from "@/components/SegmentedControl";
import { Tag } from "@/components/Tag";
import { ThemeMode, useAppContext } from "@/context/AppContext";
import { useScreenHorizontalPadding, useThemeTokens } from "@/theme";
import { formatMonthYearLabel } from "@/utils/formatters";
import { CURRENCY_OPTIONS } from "../constants";
import { useDrachma } from "../context/DrachmaContext";
import { AccountAuthModal } from "../modals/AccountAuthModal";
import { MealTemplatesModal } from "../modals/MealTemplatesModal";
import { exportDrachmaExcelReport, exportDrachmaJsonFile, exportDrachmaPdfReport } from "../utils/exports";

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

export function DrachmaSettingsScreen() {
  const { state, actions } = useDrachma();
  const { state: appState, setThemeMode, pushToast } = useAppContext();
  const tokens = useThemeTokens();
  const horizontalPadding = useScreenHorizontalPadding();

  const [authModalVisible, setAuthModalVisible] = useState(false);
  const [templatesModalVisible, setTemplatesModalVisible] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const account = state.account;
  const currencyCode = state.settings.currency_code;

  const handleSync = async () => {
    setSyncing(true);
    try {
      await actions.syncNow();
    } finally {
      setSyncing(false);
    }
  };

  const handleImportJson = async (forcedMode?: "merge" | "replace") => {
    const runImport = async (mode: "merge" | "replace") => {
      try {
        const picked = await DocumentPicker.getDocumentAsync({
          type: "application/json",
          copyToCacheDirectory: true,
          multiple: false,
        });
        if (picked.canceled || !picked.assets?.[0]?.uri) {
          return;
        }
        let raw = "";
        if (Platform.OS === "web" && picked.assets[0].file) {
          raw = await picked.assets[0].file.text();
        } else {
          raw = await FileSystem.readAsStringAsync(picked.assets[0].uri);
        }
        await actions.importBackup(raw, mode);
      } catch (error) {
        pushToast("error", error instanceof Error ? error.message : "Could not read backup file.");
      }
    };

    if (forcedMode) {
      await runImport(forcedMode);
      return;
    }

    if (Platform.OS === "web" && typeof window !== "undefined") {
      const replace = window.confirm("Press OK to MERGE backup with current data, or Cancel to abort.");
      if (replace) {
        await runImport("merge");
      }
      return;
    }

    Alert.alert("Import Drachma backup", "Merge with existing records or replace current account data?", [
      { text: "Cancel", style: "cancel" },
      { text: "Merge", onPress: () => void runImport("merge") },
      { text: "Replace", style: "destructive", onPress: () => void runImport("replace") },
    ]);
  };

  const handleExport = async (kind: "xlsx" | "pdf" | "json") => {
    if (!account) return;
    try {
      if (kind === "xlsx") {
        await exportDrachmaExcelReport(account.id, { kind: "month", monthKey: state.monthKey });
        pushToast("success", "Excel report exported.");
      } else if (kind === "pdf") {
        await exportDrachmaPdfReport(account.id, { kind: "month", monthKey: state.monthKey });
        pushToast("success", "PDF report ready.");
      } else {
        await exportDrachmaJsonFile(account.id);
        pushToast("success", "JSON backup exported.");
      }
    } catch (error) {
      pushToast("error", error instanceof Error ? error.message : "Export failed.");
    }
  };

  return (
    <Screen title="Drachma Settings" subtitle={account ? account.email : "Not signed in"} scroll={false}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: horizontalPadding,
          paddingTop: tokens.spacing.lg,
          paddingBottom: tokens.spacing.xl,
          gap: tokens.spacing.sectionGap,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Account & Sync */}
        <Section eyebrow="Personal account & sync" card>
          {account ? (
            <>
              <View style={{ padding: tokens.spacing.lg, gap: tokens.spacing.md }}>
                <View style={styles.accountRow}>
                  <View style={[styles.avatar, { backgroundColor: tokens.colors.brandTint }]}>
                    <Text style={[tokens.typography.heading, { color: tokens.colors.brand }]}>
                      {account.name.slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text numberOfLines={1} style={[tokens.typography.heading, { color: tokens.colors.ink }]}>
                      {account.name}
                    </Text>
                    <Text numberOfLines={1} style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
                      {account.email}
                    </Text>
                  </View>
                  <Tag
                    label={state.pendingSyncCount > 0 ? `${state.pendingSyncCount} pending` : "Synced"}
                    tone={state.pendingSyncCount > 0 ? "amber" : "brand"}
                    dot
                  />
                </View>

                <View
                  style={[
                    styles.syncMetaBox,
                    {
                      backgroundColor: tokens.colors.bg,
                      borderRadius: tokens.radius.control,
                      padding: tokens.spacing.md,
                      gap: tokens.spacing.xs,
                    },
                  ]}
                >
                  <View style={styles.syncMetaRow}>
                    <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>Storage mode</Text>
                    <Text
                      numberOfLines={1}
                      style={[
                        tokens.typography.secondaryMedium,
                        { color: tokens.colors.ink, flexShrink: 1, textAlign: "right" },
                      ]}
                    >
                      {account.sync_endpoint ? "Remote sync" : "Offline-first SQLite"}
                    </Text>
                  </View>
                  {account.sync_endpoint ? (
                    <View style={styles.syncMetaRow}>
                      <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>Endpoint</Text>
                      <Text
                        numberOfLines={1}
                        style={[
                          tokens.typography.secondary,
                          { color: tokens.colors.inkMuted, flex: 1, textAlign: "right" },
                        ]}
                      >
                        {account.sync_endpoint}
                      </Text>
                    </View>
                  ) : null}
                  {account.last_synced_at ? (
                    <View style={styles.syncMetaRow}>
                      <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>Last synced</Text>
                      <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.ink }]}>
                        {new Date(account.last_synced_at).toLocaleString()}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View style={[styles.rowGap, { gap: tokens.spacing.sm }]}>
                  <Button
                    label={syncing ? "Syncing..." : "Sync now"}
                    variant="primary"
                    size="compact"
                    icon="cloud-sync-outline"
                    flex
                    disabled={syncing}
                    onPress={() => void handleSync()}
                  />
                  <Button
                    label="Accounts"
                    variant="secondary"
                    size="compact"
                    icon="account-switch-outline"
                    flex
                    onPress={() => setAuthModalVisible(true)}
                  />
                </View>
              </View>

              <View style={[styles.divider, { backgroundColor: tokens.colors.line }]} />

              <ListRow
                title="Compact storage & cache"
                subtitle="Optimize local SQLite database"
                leadingIcon="broom"
                chevron
                showDivider
                dividerInset={tokens.spacing.lg}
                onPress={() => void actions.compactStorage()}
              />

              <View style={{ paddingHorizontal: tokens.spacing.lg, paddingVertical: tokens.spacing.xs }}>
                <Button
                  label="Sign out"
                  variant="dangerText"
                  size="compact"
                  icon="logout"
                  fullWidth
                  onPress={() => void actions.signOutAccount()}
                />
              </View>
            </>
          ) : (
            <View style={{ padding: tokens.spacing.lg, gap: tokens.spacing.md }}>
              <View style={styles.signedOutHeader}>
                <View style={[styles.avatar, { backgroundColor: tokens.colors.brandTint }]}>
                  <AppIcon name="account-circle-outline" size="inline" color={tokens.colors.brand} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>No account connected</Text>
                  <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
                    Sign in or create a local profile to track budgets and export reports.
                  </Text>
                </View>
              </View>
              <Button
                label="Sign in or create account"
                variant="primary"
                icon="account-circle-outline"
                onPress={() => setAuthModalVisible(true)}
              />
            </View>
          )}
        </Section>

        {account ? (
          <>
            {/* Currency & Meal Templates */}
            <Section eyebrow="Drachma preferences" card>
              <View style={{ padding: tokens.spacing.lg, gap: tokens.spacing.md }}>
                <View style={{ gap: tokens.spacing.xs }}>
                  <Text style={[tokens.typography.bodyMedium, { color: tokens.colors.ink }]}>Currency</Text>
                  <View style={[styles.currencyGrid, { gap: tokens.spacing.xs }]}>
                    {CURRENCY_OPTIONS.map((opt) => {
                      const selected = currencyCode === opt.code;
                      return (
                        <Pressable
                          key={opt.code}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          onPress={() => void actions.updateCurrency(opt.code)}
                          style={[
                            styles.currencyChip,
                            {
                              borderColor: selected ? tokens.colors.brand : tokens.colors.line,
                              backgroundColor: selected ? tokens.colors.brandTint : tokens.colors.bg,
                              borderRadius: tokens.radius.control,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              tokens.typography.secondaryStrong,
                              { color: selected ? tokens.colors.brand : tokens.colors.ink },
                            ]}
                          >
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>

              <View style={[styles.divider, { backgroundColor: tokens.colors.line }]} />

              <ListRow
                title="Meal templates"
                subtitle={`${state.mealTemplates.filter((t) => t.is_active === 1).length} active templates`}
                leadingIcon="silverware-fork-knife"
                chevron
                showDivider={false}
                onPress={() => setTemplatesModalVisible(true)}
              />
            </Section>

            {/* Exports & Backups */}
            <Section eyebrow="Exports & backups" card>
              <ListRow
                title="Export Excel (.xlsx)"
                subtitle={`${formatMonthYearLabel(state.monthKey)} workbook`}
                leadingIcon="file-excel-outline"
                chevron
                showDivider
                dividerInset={tokens.spacing.lg}
                onPress={() => void handleExport("xlsx")}
              />
              <ListRow
                title="Export PDF report"
                subtitle={`${formatMonthYearLabel(state.monthKey)} summary`}
                leadingIcon="file-pdf-box"
                chevron
                showDivider
                dividerInset={tokens.spacing.lg}
                onPress={() => void handleExport("pdf")}
              />
              <ListRow
                title="Export JSON backup"
                subtitle="Full snapshot of this account"
                leadingIcon="download-outline"
                chevron
                showDivider
                dividerInset={tokens.spacing.lg}
                onPress={() => void handleExport("json")}
              />
              {Platform.OS === "web" ? (
                <>
                  <ListRow
                    title="Merge JSON backup"
                    subtitle="Add records from a backup file"
                    leadingIcon="upload-outline"
                    chevron
                    showDivider
                    dividerInset={tokens.spacing.lg}
                    onPress={() => void handleImportJson("merge")}
                  />
                  <ListRow
                    title="Replace from JSON backup"
                    subtitle="Overwrite current account data"
                    leadingIcon="refresh"
                    chevron
                    showDivider={false}
                    onPress={() => {
                      if (typeof window !== "undefined" && !window.confirm("Replace all Drachma data for this account? This cannot be undone.")) {
                        return;
                      }
                      void handleImportJson("replace");
                    }}
                  />
                </>
              ) : (
                <ListRow
                  title="Restore JSON backup"
                  subtitle="Merge or replace from file"
                  leadingIcon="upload-outline"
                  chevron
                  showDivider={false}
                  onPress={() => void handleImportJson()}
                />
              )}
            </Section>
          </>
        ) : null}

        {/* Appearance (shared with Lock-In) */}
        <Section eyebrow="Appearance" card>
          <View style={{ paddingHorizontal: tokens.spacing.lg, paddingVertical: tokens.spacing.md, gap: tokens.spacing.sm }}>
            <Text style={[tokens.typography.bodyMedium, { color: tokens.colors.ink }]}>Theme</Text>
            <SegmentedControl
              compact
              options={["System", "Light", "Dark"]}
              value={THEME_MODE_TO_LABEL[appState.themeMode]}
              onChange={(label) => void setThemeMode(LABEL_TO_THEME_MODE[label])}
            />
          </View>
        </Section>
      </ScrollView>

      <AccountAuthModal
        visible={authModalVisible}
        accounts={state.accounts}
        activeAccount={state.account}
        defaultCurrency={currencyCode}
        onClose={() => setAuthModalVisible(false)}
        onCreateAccount={actions.createAccount}
        onSignIn={actions.signInAccount}
        onSwitchAccount={actions.switchAccount}
        onUpdateSyncConfig={actions.updateSyncConfig}
      />

      {account ? (
        <MealTemplatesModal
          visible={templatesModalVisible}
          templates={state.mealTemplates}
          currencyCode={currencyCode}
          onClose={() => setTemplatesModalVisible(false)}
          onSaveTemplate={actions.saveMealTemplate}
          onDeleteTemplate={actions.deleteMealTemplate}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  accountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  signedOutHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  syncMetaBox: {
    width: "100%",
  },
  syncMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  rowGap: {
    flexDirection: "row",
  },
  currencyGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  currencyChip: {
    borderWidth: 1,
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  divider: {
    height: 1,
    marginLeft: 16,
  },
});
