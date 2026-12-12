import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { Settings } from "@/types";
import { toDateTimeOnDate } from "./formatters";
import { getBreakWarningTriggerSec } from "./timeCalculations";

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function requestNotificationPermissions() {
  if (Platform.OS === "web") {
    return false;
  }

  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) {
      return true;
    }

    const next = await Notifications.requestPermissionsAsync({
      android: {
        allowAlert: true,
        allowBadge: false,
        allowSound: false,
      },
    });

    if (Platform.OS === "android") {
      try {
        await Notifications.setNotificationChannelAsync("lock-in-default", {
          name: "Lock-In",
          importance: Notifications.AndroidImportance.DEFAULT,
        });
      } catch {
        // Ignore channel setup errors in Expo Go / restricted environments
      }
    }

    return next.granted;
  } catch {
    return false;
  }
}

export async function scheduleAutoPunchOutNotification(date: string, settings: Settings) {
  if (Platform.OS === "web") {
    return null;
  }

  const triggerDate = toDateTimeOnDate(date, settings.workEndTime);
  if (triggerDate <= new Date()) {
    return null;
  }

  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: "Lock-In",
        body: "Your session has been automatically closed at Work End Time.",
      },
      trigger: {
        channelId: "lock-in-default",
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
      },
    });
  } catch {
    return null;
  }
}

export async function scheduleBreakWarningNotification(params: {
  breakUsedSec: number;
  date: string;
  settings: Settings;
  isHalfDay?: boolean;
}) {
  if (Platform.OS === "web") {
    return null;
  }

  const triggerAtUsedSec = getBreakWarningTriggerSec(params.settings, params.isHalfDay);
  if (params.breakUsedSec > triggerAtUsedSec) {
    return null;
  }

  const delaySeconds = params.breakUsedSec === triggerAtUsedSec
    ? 1
    : triggerAtUsedSec - params.breakUsedSec;
  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: "Break allowance",
        body: `You have ${params.settings.breakWarningThresholdMinutes} minutes of break time remaining today.`,
      },
      trigger: {
        channelId: "lock-in-default",
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, delaySeconds),
      },
    });
  } catch {
    return null;
  }
}

export async function cancelAllLockInNotifications() {
  if (Platform.OS === "web") {
    return;
  }

  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Ignore cancellation errors when notifications are unavailable
  }
}
