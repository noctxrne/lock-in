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
  const darkMode = state.settings.darkMode;
  const cardBg = darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow;

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={[tokens.typography.sectionHeading, { color: tokens.colors.onSurface }]}>Data Transfer</Text>
          <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
            Export the current app data as JSON or import a JSON backup file. Only the latest 2 months are retained; older records are discarded.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: cardBg,
              borderColor: tokens.colors.outlineVariant,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          <Text style={[tokens.typography.sectionHeading, { color: tokens.colors.onSurface }]}>Export</Text>
          <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
            Generate a JSON backup file and open the system share/save sheet.
          </Text>
          <PunchButton size="compact" label="Export JSON" icon="download" onPress={onExport} />
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: cardBg,
              borderColor: tokens.colors.outlineVariant,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          <Text style={[tokens.typography.sectionHeading, { color: tokens.colors.onSurface }]}>Import</Text>
          <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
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
  card: {
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
});
