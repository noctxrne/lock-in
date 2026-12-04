import { MaterialCommunityIcons } from "@expo/vector-icons";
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
      <View style={styles.brandWrap}>
        <View
          style={[
            styles.brandIconWrap,
            {
              backgroundColor: tokens.colors.primary,
              borderRadius: tokens.radius.sm,
            },
          ]}
        >
          <MaterialCommunityIcons
            name="lock-clock"
            size={18}
            color={tokens.colors.onPrimary}
          />
        </View>
        <Text
          style={[
            tokens.typography.screenTitle,
            { color: tokens.colors.onSurface },
          ]}
        >
          {title}
        </Text>
      </View>

      <View style={styles.rightWrap}>
        <View
          style={[
            styles.offlinePill,
            {
              backgroundColor: tokens.colors.surfaceLow,
              borderColor: tokens.colors.outlineVariant,
            },
          ]}
        >
          <View style={[styles.offlineDot, { backgroundColor: tokens.colors.success }]} />
          <Text
            style={[
              tokens.typography.badge,
              { color: tokens.colors.onSurfaceVariant },
            ]}
          >
            Offline
          </Text>
        </View>

        <Pressable
          accessibilityLabel="Toggle dark mode"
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
          <MaterialCommunityIcons
            name="theme-light-dark"
            size={18}
            color={tokens.colors.onSurfaceVariant}
          />
        </Pressable>
      </View>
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
  brandWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  brandIconWrap: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  rightWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  offlinePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  offlineDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  themeButton: {
    width: 36,
    height: 36,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
