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
  await seedSettings();
  const db = await getDb();
  const rows = await db.getAllAsync<{ key: string; value: string }>("SELECT * FROM settings");
  const merged = defaultSettings();

  for (const row of rows) {
    const matchingKey = Object.keys(SETTINGS_KEY_MAP).find((key) => SETTINGS_KEY_MAP[key as keyof Settings] === row.key);
    if (!matchingKey) {
      continue;
    }
    (merged as Record<string, unknown>)[matchingKey] = JSON.parse(row.value);
  }

  return merged;
}

export async function updateSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  await withTransaction(async (db) => {
    await db.runAsync(
      "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      [key, JSON.stringify(value)],
    );
  });
}

export async function updateSettings(settings: Partial<Settings>) {
  await withTransaction(async (db) => {
    for (const [key, value] of Object.entries(settings)) {
      await db.runAsync(
        "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        [key, JSON.stringify(value)],
      );
    }
  });
}
