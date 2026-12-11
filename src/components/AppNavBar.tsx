import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppMode } from "@/drachma/types";
import { useThemeTokens } from "@/theme";
import { AppIcon, AppIconName } from "./AppIcon";

const TAB_CONFIG: Record<string, { label: string; icon: AppIconName }> = {
  Punch: { label: "Punch", icon: "fingerprint" },
  Timeline: { label: "Timeline", icon: "calendar-month-outline" },
  Activity: { label: "Activity", icon: "history" },
  Settings: { label: "Settings", icon: "tune" },
  Meals: { label: "Meals", icon: "silverware-fork-knife" },
  Expenses: { label: "Expenses", icon: "wallet-outline" },
  Analytics: { label: "Analytics", icon: "chart-donut" },
  DrachmaSettings: { label: "Settings", icon: "tune" },
};

export function AppNavBar({
  state,
  descriptors,
  navigation,
  hasUnreadActivity = false,
  appMode,
  onSwitchWorkspace,
}: BottomTabBarProps & {
  hasUnreadActivity?: boolean;
  appMode?: AppMode;
  onSwitchWorkspace?: () => void;
}) {
  const tokens = useThemeTokens();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const pillWidth = width < 360 ? 44 : tokens.sizes.navPillWidth;
  const switchTargetLabel = appMode === "drachma" ? "Lock-In" : "Drachma";
  const switchTargetIcon: AppIconName = appMode === "drachma" ? "fingerprint" : "wallet-outline";

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: tokens.colors.surface,
          borderTopColor: tokens.colors.line,
          paddingBottom: insets.bottom,
          height: tokens.sizes.navBarHeight + insets.bottom,
        },
      ]}
    >
      <View
        style={[
          styles.row,
          {
            height: tokens.sizes.navBarHeight,
            paddingHorizontal: tokens.spacing.xs,
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const config = TAB_CONFIG[route.name] ?? {
            label: typeof options.tabBarLabel === "string" ? options.tabBarLabel : route.name,
            icon: "circle-outline" as AppIconName,
          };
          const color = focused ? tokens.colors.brand : tokens.colors.inkMuted;
          const showUnreadDot = route.name === "Activity" && hasUnreadActivity && !focused;

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: "tabLongPress",
              target: route.key,
            });
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? config.label}
              onPress={onPress}
              onLongPress={onLongPress}
              style={({ pressed }) => [
                styles.tabItem,
                {
                  minHeight: tokens.sizes.touchMin,
                  minWidth: tokens.sizes.touchMin,
                  opacity: pressed ? 0.72 : 1,
                },
              ]}
            >
              <View
                style={[
                  styles.pill,
                  {
                    width: pillWidth,
                    height: tokens.sizes.navPillHeight,
                    borderRadius: tokens.radius.pill,
                    backgroundColor: focused ? tokens.colors.brandTint : "transparent",
                  },
                ]}
              >
                <AppIcon name={config.icon} size="nav" color={color} />
                {showUnreadDot ? (
                  <View
                    style={[
                      styles.badgeDot,
                      {
                        width: tokens.sizes.badgeDot,
                        height: tokens.sizes.badgeDot,
                        borderRadius: tokens.radius.pill,
                        backgroundColor: tokens.colors.brand,
                        right: Math.round(pillWidth * 0.22),
                      },
                    ]}
                  />
                ) : null}
              </View>
              <Text
                numberOfLines={1}
                style={[
                  tokens.typography.micro,
                  {
                    color,
                    marginTop: tokens.spacing.xs,
                  },
                ]}
              >
                {config.label}
              </Text>
            </Pressable>
          );
        })}

        {onSwitchWorkspace ? (
          <>
            <View style={[styles.switchDivider, { backgroundColor: tokens.colors.lineStrong }]} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Switch to ${switchTargetLabel} workspace`}
              onPress={onSwitchWorkspace}
              style={({ pressed }) => [
                styles.tabItem,
                {
                  minHeight: tokens.sizes.touchMin,
                  minWidth: tokens.sizes.touchMin,
                  opacity: pressed ? 0.72 : 1,
                },
              ]}
            >
              {({ pressed }) => (
                <>
                  <View
                    style={[
                      styles.pill,
                      {
                        width: pillWidth,
                        height: tokens.sizes.navPillHeight,
                        borderRadius: tokens.radius.pill,
                        borderWidth: StyleSheet.hairlineWidth,
                        borderColor: tokens.colors.lineStrong,
                        backgroundColor: pressed ? tokens.colors.surfaceAlt : tokens.colors.bg,
                      },
                    ]}
                  >
                    <AppIcon name={switchTargetIcon} size="nav" color={tokens.colors.ink} />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[
                      tokens.typography.micro,
                      {
                        color: tokens.colors.inkMuted,
                        marginTop: tokens.spacing.xs,
                      },
                    ]}
                  >
                    {switchTargetLabel}
                  </Text>
                </>
              )}
            </Pressable>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pill: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  badgeDot: {
    position: "absolute",
    top: 4,
  },
  switchDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
    marginHorizontal: 2,
    alignSelf: "center",
  },
});
