import { Feather } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

export function AppHeader({ title }: { title: string }) {
  const { state, updateAppSetting } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);

  return (
    <View
      style={[
        styles.header,
        {
          backgroundColor: tokens.colors.surface,
          borderBottomColor: tokens.colors.outlineVariant,
        },
      ]}
    >
      <Text style={[tokens.typography.screenTitle, { color: tokens.colors.onSurface }]}>
        {title}
      </Text>

      <Pressable
        accessibilityLabel={state.settings.darkMode ? "Switch to light mode" : "Switch to dark mode"}
        onPress={() => void updateAppSetting("darkMode", !state.settings.darkMode)}
        style={({ pressed }) => [
          styles.themeButton,
          {
            backgroundColor: tokens.colors.surfaceLow,
            borderColor: tokens.colors.outlineVariant,
            borderRadius: tokens.radius.sm,
            opacity: pressed ? 0.75 : 1,
          },
        ]}
      >
        <Feather
          name={state.settings.darkMode ? "sun" : "moon"}
          size={17}
          color={tokens.colors.onSurfaceVariant}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  themeButton: {
    width: 34,
    height: 34,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
