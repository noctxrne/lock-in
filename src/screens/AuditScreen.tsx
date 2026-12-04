import { FlatList, Platform, StyleSheet, Text, View } from "react-native";
import { Screen } from "@/components/Screen";
import { AuditRow } from "@/components/AuditRow";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

export function AuditScreen() {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const darkMode = state.settings.darkMode;

  return (
    <Screen title="Audit" scroll={false} contentStyle={styles.container}>
      <FlatList
        data={state.auditLogs}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => <AuditRow item={item} />}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>
              Activity log
            </Text>
            <Text style={[tokens.typography.monoSm, { color: tokens.colors.outline }]}>
              {state.auditLogs.length} event{state.auditLogs.length === 1 ? "" : "s"}
            </Text>
          </View>
        }
        ListEmptyComponent={
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: darkMode ? tokens.colors.surfaceLow : tokens.colors.surfaceLowest,
                borderColor: tokens.colors.outlineVariant,
                borderRadius: tokens.radius.card,
              },
            ]}
          >
            <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant, textAlign: "center" }]}>
              Activity appears here as you punch in, take breaks, and edit sessions.
            </Text>
          </View>
        }
        contentContainerStyle={styles.listContent}
        initialNumToRender={15}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews={Platform.OS === "android"}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 0,
    gap: 0,
  },
  listContent: {
    padding: 16,
    gap: 10,
    paddingBottom: 32,
  },
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 4,
  },
  emptyCard: {
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
  },
});
