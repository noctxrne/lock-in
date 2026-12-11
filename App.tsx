import { NavigationContainer, DefaultTheme, DarkTheme } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { StatusBar } from "expo-status-bar";
import { Image, StyleSheet, View } from "react-native";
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
  Punch: {
    light: require("./assets/tab-icons/punch-light.png"),
    dark: require("./assets/tab-icons/punch-dark.png"),
  },
  Timeline: {
    light: require("./assets/tab-icons/timeline-light.png"),
    dark: require("./assets/tab-icons/timeline-dark.png"),
  },
  Audit: {
    light: require("./assets/tab-icons/audit-light.png"),
    dark: require("./assets/tab-icons/audit-dark.png"),
  },
  Settings: {
    light: require("./assets/tab-icons/settings-light.png"),
    dark: require("./assets/tab-icons/settings-dark.png"),
  },
} as const;

function TabIcon({
  routeName,
  darkMode,
  focused: _focused,
}: {
  routeName: keyof typeof tabIcons;
  darkMode: boolean;
  focused: boolean;
}) {
  const source = darkMode ? tabIcons[routeName].dark : tabIcons[routeName].light;

  return (
    <View style={styles.tabIconWrap}>
      <Image source={source} style={styles.tabIconImage} resizeMode="contain" />
    </View>
  );
}

function RootNavigator() {
  const { state, refreshReport, refreshAuditLogs } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const insets = useSafeAreaInsets();

  return (
    <NavigationContainer
      theme={{
        ...(state.settings.darkMode ? DarkTheme : DefaultTheme),
        colors: {
          ...(state.settings.darkMode ? DarkTheme.colors : DefaultTheme.colors),
          background: tokens.colors.background.primary,
          card: tokens.colors.background.secondary,
          border: tokens.colors.border,
          text: tokens.colors.text.primary,
          primary: tokens.colors.accent,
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
            backgroundColor: tokens.colors.background.secondary,
            borderTopColor: tokens.colors.border,
            height: 64 + insets.bottom,
            paddingTop: 8,
            paddingBottom: Math.max(8, insets.bottom),
          },
          tabBarActiveTintColor: tokens.colors.accent,
          tabBarInactiveTintColor: tokens.colors.text.secondary,
          tabBarIconStyle: {
            marginBottom: 2,
          },
          tabBarLabelStyle: {
            fontSize: 12,
            fontWeight: "600",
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
        <Tab.Screen
          name="Timeline"
          component={HistoryScreen}
          listeners={{ focus: () => { void refreshReport(); } }}
        />
        <Tab.Screen
          name="Audit"
          component={AuditScreen}
          listeners={{ focus: () => { void refreshAuditLogs(); } }}
        />
        <Tab.Screen
          name="Settings"
          component={SettingsScreen}
          listeners={{ focus: () => { void refreshReport(); } }}
        />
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
  tabIconWrap: {
    width: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  tabIconImage: {
    width: 22,
    height: 22,
  },
});
