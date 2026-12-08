import { Settings } from "@/types";
import { defaultSettings } from "@/utils/timeCalculations";
import { getDb, withTransaction } from "./client";

const SETTINGS_KEY_MAP: Record<keyof Settings, string> = {
  workStartTime: "workStartTime",
  workEndTime: "workEndTime",
  requiredWorkHours: "requiredWorkHours",
  breakAllowanceMinutes: "breakAllowanceMinutes",
  darkMode: "darkMode",
  breakWarningThresholdMinutes: "breakWarningThresholdMinutes",
  annualCasualLeaveCount: "annualCasualLeaveCount",
  annualSickLeaveCount: "annualSickLeaveCount",
  casualLeaveCarryOver: "casualLeaveCarryOver",
  sickLeaveCarryOver: "sickLeaveCarryOver",
};
const SETTINGS_KEY_COUNT = Object.keys(SETTINGS_KEY_MAP).length;

let cachedSettings: Settings | null = null;
let settingsPromise: Promise<Settings> | null = null;
let settingsCacheVersion = 0;

export function invalidateSettingsCache() {
  settingsCacheVersion += 1;
  cachedSettings = null;
  settingsPromise = null;
}

export async function seedSettings() {
  const defaults = defaultSettings();
  await withTransaction(async (tx) => {
    for (const [key, value] of Object.entries(defaults)) {
      await tx.runAsync(
        "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
        [key, JSON.stringify(value)],
      );
    }
  });
  return defaults;
}

export async function getSettings(): Promise<Settings> {
  if (cachedSettings) {
    return { ...cachedSettings };
  }
  if (settingsPromise) {
    const loaded = await settingsPromise;
    return { ...loaded };
  }

  const loadVersion = settingsCacheVersion;
  const activePromise = (async () => {
    const db = await getDb();
    const rows = await db.getAllAsync<{ key: string; value: string }>("SELECT key, value FROM settings");
    const merged = defaultSettings();
    const seenKeys = new Set<string>();

    for (const row of rows) {
      if (!Object.prototype.hasOwnProperty.call(SETTINGS_KEY_MAP, row.key)) {
        continue;
      }
      seenKeys.add(row.key);
      (merged as Record<string, unknown>)[row.key] = JSON.parse(row.value);
    }

    if (seenKeys.size < SETTINGS_KEY_COUNT) {
      await seedSettings();
    }

    if (loadVersion === settingsCacheVersion) {
      cachedSettings = merged;
    }
    return merged;
  })();

  settingsPromise = activePromise;
  try {
    const loaded = await activePromise;
    return { ...loaded };
  } finally {
    if (settingsPromise === activePromise) {
      settingsPromise = null;
    }
  }
}

export async function updateSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  invalidateSettingsCache();
  await withTransaction(async (db) => {
    await db.runAsync(
      "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      [key, JSON.stringify(value)],
    );
  });
  invalidateSettingsCache();
}

export async function updateSettings(settings: Partial<Settings>) {
  invalidateSettingsCache();
  await withTransaction(async (db) => {
    for (const [key, value] of Object.entries(settings)) {
      await db.runAsync(
        "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        [key, JSON.stringify(value)],
      );
    }
  });
  invalidateSettingsCache();
}
