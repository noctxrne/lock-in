import { FlatList, Platform, StyleSheet } from "react-native";
import { Screen } from "@/components/Screen";
import { AuditRow } from "@/components/AuditRow";
import { useAppContext } from "@/context/AppContext";

export function AuditScreen() {
  const { state } = useAppContext();
  return (
    <Screen scroll={false} contentStyle={styles.container}>
      <FlatList
        data={state.auditLogs}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => <AuditRow item={item} />}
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
    gap: 16,
  },
});
