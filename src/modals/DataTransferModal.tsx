import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { ListRow } from "@/components/ListRow";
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
  onImport: (mode?: "merge" | "replace") => void;
}) {
  const tokens = useThemeTokens();

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <ScrollView
        contentContainerStyle={{ gap: tokens.spacing.lg, paddingBottom: tokens.spacing.sm }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>Backup and restore</Text>
          <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
            Export a JSON backup or restore one from this device. Only the latest 2 months are retained.
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              borderColor: tokens.colors.line,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          <ListRow
            title="Export JSON backup"
            subtitle="Save or share a full snapshot"
            leadingIcon="download-outline"
            chevron
            onPress={onExport}
            showDivider
            dividerInset={tokens.spacing.lg}
          />
          {Platform.OS === "web" ? (
            <>
              <ListRow
                title="Merge JSON backup"
                subtitle="Add records from a backup file"
                leadingIcon="upload-outline"
                chevron
                onPress={() => onImport("merge")}
                showDivider
                dividerInset={tokens.spacing.lg}
              />
              <ListRow
                title="Replace all data"
                subtitle="Overwrite local records with backup"
                leadingIcon="refresh"
                chevron
                onPress={() => onImport("replace")}
                showDivider={false}
              />
            </>
          ) : (
            <ListRow
              title="Import JSON backup"
              subtitle="Merge or replace from file"
              leadingIcon="upload-outline"
              chevron
              onPress={() => onImport()}
              showDivider={false}
            />
          )}
        </View>

        <Button label="Done" variant="secondary" fullWidth onPress={onClose} />
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 4,
  },
  card: {
    borderWidth: 1,
    overflow: "hidden",
  },
});
