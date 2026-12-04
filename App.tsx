import "react-native-gesture-handler";
import { DarkTheme, DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppNavBar } from "@/components/AppNavBar";
import { ToastNotification } from "@/components/ToastNotification";
import { AppProvider, useAppContext } from "@/context/AppContext";
import { AuditScreen } from "@/screens/AuditScreen";
import { HistoryScreen } from "@/screens/HistoryScreen";
import { PunchScreen } from "@/screens/PunchScreen";
import { SettingsScreen } from "@/screens/SettingsScreen";
import { ThemeModeProvider, useThemeTokens } from "@/theme";

const Tab = createBottomTabNavigator();

function RootNavigator() {
  const { state, markActivitySeen } = useAppContext();
  const tokens = useThemeTokens(state.resolvedDarkMode);
  const latestAuditId = state.auditLogs[0]?.id ?? 0;
  const hasUnreadActivity =
    state.lastSeenAuditId !== null && latestAuditId > state.lastSeenAuditId;

  return (
    <ThemeModeProvider darkMode={state.resolvedDarkMode}>
      <NavigationContainer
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
        <ToastNotification />
        <StatusBar style={state.resolvedDarkMode ? "light" : "dark"} />
        <Tab.Navigator
          initialRouteName="Punch"
          screenOptions={{
            headerShown: false,
            freezeOnBlur: true,
          }}
          tabBar={(props) => <AppNavBar {...props} hasUnreadActivity={hasUnreadActivity} />}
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
      </NavigationContainer>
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
