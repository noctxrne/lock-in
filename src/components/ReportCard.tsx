import { Feather } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

export function ReportCard({
  value,
  label,
  tone = "default",
  icon,
}: {
  value: string;
  label: string;
  tone?: "default" | "success" | "warning";
  icon?: keyof typeof Feather.glyphMap;
}) {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const color = tone === "success" ? tokens.colors.success : tone === "warning" ? tokens.colors.warning : tokens.colors.text.primary;
  return (
    <View style={[styles.card, { backgroundColor: tokens.colors.background.secondary, borderColor: tokens.colors.border }]}>
      {icon ? <Feather name={icon} size={16} color={tokens.colors.text.secondary} /> : null}
      <Text style={[styles.value, { color }]}>{value}</Text>
      <Text style={{ color: tokens.colors.text.secondary }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  value: {
    fontSize: 28,
    fontWeight: "700",
  },
});
