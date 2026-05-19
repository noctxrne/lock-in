import { Feather } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

export function SectionHeader({
  icon,
  title,
  subtitle,
  onIconPress,
  rightIcon,
  onRightIconPress,
}: {
  icon: keyof typeof Feather.glyphMap;
  title: string;
  subtitle?: string;
  onIconPress?: () => void;
  rightIcon?: keyof typeof Feather.glyphMap;
  onRightIconPress?: () => void;
}) {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);

  return (
    <View style={styles.row}>
      <Pressable
        onPress={onIconPress}
        disabled={!onIconPress}
        style={[styles.iconWrap, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}
      >
        <Feather name={icon} size={16} color={tokens.colors.accent} />
      </Pressable>
      <View style={styles.textWrap}>
        <Text style={[styles.title, { color: tokens.colors.text.primary }]}>{title}</Text>
        {subtitle ? <Text style={{ color: tokens.colors.text.secondary }}>{subtitle}</Text> : null}
      </View>
      {rightIcon ? (
        <Pressable
          onPress={onRightIconPress}
          disabled={!onRightIconPress}
          style={[styles.rightIconWrap, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}
        >
          <Feather name={rightIcon} size={15} color={tokens.colors.text.secondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  rightIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
  },
});
