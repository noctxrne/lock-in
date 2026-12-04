import "react-native-gesture-handler";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { NavigationContainer, DefaultTheme, DarkTheme } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { AppProvider, useAppContext } from "@/context/AppContext";
import { PunchScreen } from "@/screens/PunchScreen";
import { HistoryScreen } from "@/screens/HistoryScreen";
import { AuditScreen } from "@/screens/AuditScreen";
import { SettingsScreen } from "@/screens/SettingsScreen";
import { ToastNotification } from "@/components/ToastNotification";
import { useThemeTokens } from "@/theme";

const Tab = createBottomTabNavigator();

const tabIcons = {
  Punch: "clock-outline",
  Timeline: "calendar-month-outline",
  Audit: "history",
  Settings: "tune",
} as const;

function TabIcon({
  routeName,
  darkMode,
  focused,
}: {
  routeName: keyof typeof tabIcons;
  darkMode: boolean;
  focused: boolean;
}) {
  const tokens = useThemeTokens(darkMode);
  const iconColor = focused ? tokens.colors.onSecondaryContainer : tokens.colors.onSurfaceVariant;

  return (
    <View
      style={[
        styles.tabIconPill,
        focused
          ? { backgroundColor: tokens.colors.secondaryContainer }
          : null,
      ]}
    >
      <MaterialCommunityIcons name={tabIcons[routeName]} size={20} color={iconColor} />
    </View>
  );
}

function RootNavigator() {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const insets = useSafeAreaInsets();

  return (
    <NavigationContainer
      theme={{
        ...(state.settings.darkMode ? DarkTheme : DefaultTheme),
        colors: {
          ...(state.settings.darkMode ? DarkTheme.colors : DefaultTheme.colors),
          background: tokens.colors.surface,
          card: tokens.colors.surfaceLowest,
          border: tokens.colors.outlineVariant,
          text: tokens.colors.onSurface,
          primary: tokens.colors.primary,
        },
      }}
    >
      <ToastNotification />
      <StatusBar style={state.settings.darkMode ? "light" : "dark"} />
      <Tab.Navigator
        initialRouteName="Punch"
        screenOptions={({ route }) => ({
          headerShown: false,
          freezeOnBlur: true,
          tabBarStyle: {
            backgroundColor: state.settings.darkMode ? tokens.colors.surfaceLow : tokens.colors.surfaceLowest,
            borderTopColor: tokens.colors.outlineVariant,
            borderTopWidth: 1,
            height: 66 + insets.bottom,
            paddingTop: 8,
            paddingBottom: Math.max(8, insets.bottom),
          },
          tabBarActiveTintColor: tokens.colors.primary,
          tabBarInactiveTintColor: tokens.colors.onSurfaceVariant,
          tabBarIconStyle: {
            marginBottom: 2,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: "600",
            letterSpacing: 0.2,
          },
          tabBarIcon: ({ focused }) => (
            <TabIcon
              routeName={route.name as keyof typeof tabIcons}
              darkMode={state.settings.darkMode}
              focused={focused}
            />
          ),
        })}
      >
        <Tab.Screen name="Punch" component={PunchScreen} />
        <Tab.Screen name="Timeline" component={HistoryScreen} />
        <Tab.Screen name="Audit" component={AuditScreen} />
        <Tab.Screen name="Settings" component={SettingsScreen} />
      </Tab.Navigator>
    </NavigationContainer>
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

const styles = StyleSheet.create({
  tabIconPill: {
    paddingHorizontal: 16,
    paddingVertical: 4,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
});
