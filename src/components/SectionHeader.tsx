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
        style={[
          styles.iconWrap,
          {
            backgroundColor: tokens.colors.secondaryContainer,
            borderRadius: tokens.radius.sm,
          },
        ]}
      >
        <Feather name={icon} size={17} color={tokens.colors.onSecondaryContainer} />
      </Pressable>
      <View style={styles.textWrap}>
        <Text style={[tokens.typography.sectionHeading, { color: tokens.colors.onSurface }]}>{title}</Text>
        {subtitle ? <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>{subtitle}</Text> : null}
      </View>
      {rightIcon ? (
        <Pressable
          onPress={onRightIconPress}
          disabled={!onRightIconPress}
          style={[
            styles.rightIconWrap,
            {
              backgroundColor: tokens.colors.surfaceLow,
              borderColor: tokens.colors.outlineVariant,
              borderRadius: tokens.radius.sm,
            },
          ]}
        >
          <Feather name={rightIcon} size={15} color={tokens.colors.onSurfaceVariant} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  iconWrap: {
    width: 34,
    height: 34,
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
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
