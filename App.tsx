import { useCallback, useEffect, useState } from "react";
import { Platform, View } from "react-native";
import { DarkTheme, DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import * as FileSystem from "expo-file-system/legacy";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppNavBar } from "@/components/AppNavBar";
import { ToastNotification } from "@/components/ToastNotification";
import { AppProvider, useAppContext } from "@/context/AppContext";
import { DrachmaProvider } from "@/drachma/context/DrachmaContext";
import { DrachmaAnalyticsScreen } from "@/drachma/screens/DrachmaAnalyticsScreen";
import { DrachmaExpensesScreen } from "@/drachma/screens/DrachmaExpensesScreen";
import { DrachmaMealsScreen } from "@/drachma/screens/DrachmaMealsScreen";
import { DrachmaSettingsScreen } from "@/drachma/screens/DrachmaSettingsScreen";
import { AppMode } from "@/drachma/types";
import { AuditScreen } from "@/screens/AuditScreen";
import { HistoryScreen } from "@/screens/HistoryScreen";
import { PunchScreen } from "@/screens/PunchScreen";
import { SettingsScreen } from "@/screens/SettingsScreen";
import { ThemeModeProvider, useThemeTokens } from "@/theme";

const Tab = createBottomTabNavigator();
const DrachmaTab = createBottomTabNavigator();

const APP_MODE_STORAGE_KEY = "lockin.appMode";
const APP_MODE_FILE_NAME = "lockin-app-mode.json";

async function loadSavedAppMode(): Promise<AppMode> {
  try {
    if (Platform.OS === "web" && typeof window !== "undefined" && window.localStorage) {
      const saved = window.localStorage.getItem(APP_MODE_STORAGE_KEY);
      if (saved === "lockin" || saved === "drachma") {
        return saved;
      }
      return "lockin";
    }
    const baseDir = FileSystem.documentDirectory ?? FileSystem.cacheDirectory;
    if (!baseDir) return "lockin";
    const uri = `${baseDir}${APP_MODE_FILE_NAME}`;
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) return "lockin";
    const parsed = JSON.parse(await FileSystem.readAsStringAsync(uri)) as { mode?: string };
    if (parsed.mode === "lockin" || parsed.mode === "drachma") {
      return parsed.mode;
    }
  } catch {
    // Fallback cleanly to Lock-In
  }
  return "lockin";
}

async function persistAppMode(mode: AppMode): Promise<void> {
  try {
    if (Platform.OS === "web" && typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(APP_MODE_STORAGE_KEY, mode);
      return;
    }
    const baseDir = FileSystem.documentDirectory ?? FileSystem.cacheDirectory;
    if (!baseDir) return;
    await FileSystem.writeAsStringAsync(`${baseDir}${APP_MODE_FILE_NAME}`, JSON.stringify({ mode }));
  } catch {
    // Non-fatal persistence error
  }
}

function RootNavigator() {
  const { state, markActivitySeen } = useAppContext();
  const tokens = useThemeTokens(state.resolvedDarkMode);
  const [appMode, setAppMode] = useState<AppMode>("lockin");

  useEffect(() => {
    void loadSavedAppMode().then(setAppMode);
  }, []);

  const handleModeChange = useCallback((next: AppMode) => {
    setAppMode(next);
    void persistAppMode(next);
  }, []);

  const toggleWorkspace = useCallback(() => {
    const next: AppMode = appMode === "lockin" ? "drachma" : "lockin";
    handleModeChange(next);
  }, [appMode, handleModeChange]);

  const latestAuditId = state.auditLogs[0]?.id ?? 0;
  const hasUnreadActivity =
    state.lastSeenAuditId !== null && latestAuditId > state.lastSeenAuditId;

  return (
    <ThemeModeProvider darkMode={state.resolvedDarkMode}>
      <DrachmaProvider active={appMode === "drachma"}>
        <View style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
          <StatusBar style={state.resolvedDarkMode ? "light" : "dark"} />
          <ToastNotification />
          <NavigationContainer
            key={appMode}
            theme={{
              ...(state.resolvedDarkMode ? DarkTheme : DefaultTheme),
              colors: {
                ...(state.resolvedDarkMode ? DarkTheme.colors : DefaultTheme.colors),
                background: tokens.colors.bg,
                card: tokens.colors.surface,
                border: tokens.colors.line,
                text: tokens.colors.ink,
                primary: tokens.colors.brand,
              },
            }}
          >
            {appMode === "lockin" ? (
              <Tab.Navigator
                initialRouteName="Punch"
                screenOptions={{
                  headerShown: false,
                  freezeOnBlur: true,
                }}
                tabBar={(props) => (
                  <AppNavBar
                    {...props}
                    hasUnreadActivity={hasUnreadActivity}
                    appMode={appMode}
                    onSwitchWorkspace={toggleWorkspace}
                  />
                )}
              >
                <Tab.Screen name="Punch" component={PunchScreen} />
                <Tab.Screen name="Timeline" component={HistoryScreen} />
                <Tab.Screen
                  name="Activity"
                  component={AuditScreen}
                  listeners={{
                    tabPress: () => markActivitySeen(),
                    focus: () => markActivitySeen(),
                  }}
                />
                <Tab.Screen name="Settings" component={SettingsScreen} />
              </Tab.Navigator>
            ) : (
              <DrachmaTab.Navigator
                initialRouteName="Meals"
                screenOptions={{
                  headerShown: false,
                  freezeOnBlur: true,
                }}
                tabBar={(props) => (
                  <AppNavBar
                    {...props}
                    appMode={appMode}
                    onSwitchWorkspace={toggleWorkspace}
                  />
                )}
              >
                <DrachmaTab.Screen name="Meals" component={DrachmaMealsScreen} />
                <DrachmaTab.Screen name="Expenses" component={DrachmaExpensesScreen} />
                <DrachmaTab.Screen name="Analytics" component={DrachmaAnalyticsScreen} />
                <DrachmaTab.Screen name="DrachmaSettings" component={DrachmaSettingsScreen} />
              </DrachmaTab.Navigator>
            )}
          </NavigationContainer>
        </View>
      </DrachmaProvider>
    </ThemeModeProvider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <RootNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}
