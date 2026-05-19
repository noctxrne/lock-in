import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

export function CenteredModal({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.scrim} onPress={onClose} />
        <View style={styles.centerWrap} pointerEvents="box-none">
          <View
            style={[
              styles.card,
              {
                backgroundColor: tokens.colors.background.secondary,
                borderColor: tokens.colors.accent,
              },
            ]}
          >
            <ScrollView
              bounces={false}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
            >
              {children}
            </ScrollView>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(7, 10, 16, 0.35)",
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
  },
  centerWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    maxHeight: "82%",
    borderRadius: 18,
    borderWidth: 2,
    overflow: "hidden",
  },
  scrollContent: {
    padding: 18,
    gap: 14,
  },
});
