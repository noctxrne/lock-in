import { ScrollView, StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { PunchButton } from "@/components/PunchButton";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

export function DataTransferModal({
  visible,
  onClose,
  onExport,
  onImport,
}: {
  visible: boolean;
  onClose: () => void;
  onExport: () => void;
  onImport: () => void;
}) {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: tokens.colors.text.primary }]}>Data Transfer</Text>
          <Text style={{ color: tokens.colors.text.secondary }}>
            Export the current app data as JSON or import a JSON backup file.
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: tokens.colors.background.tertiary, borderColor: tokens.colors.border }]}>
          <Text style={[styles.cardTitle, { color: tokens.colors.text.primary }]}>Export</Text>
          <Text style={{ color: tokens.colors.text.secondary }}>
            Generate a JSON backup file and open the system share/save sheet.
          </Text>
          <PunchButton size="compact" label="Export JSON" icon="download" onPress={onExport} />
        </View>

        <View style={[styles.card, { backgroundColor: tokens.colors.background.tertiary, borderColor: tokens.colors.border }]}>
          <Text style={[styles.cardTitle, { color: tokens.colors.text.primary }]}>Import</Text>
          <Text style={{ color: tokens.colors.text.secondary }}>
            Pick a JSON backup file from your device and restore or merge it.
          </Text>
          <PunchButton size="compact" label="Import JSON File" icon="upload" variant="secondary" onPress={onImport} />
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 14,
    paddingBottom: 10,
  },
  header: {
    gap: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
});
