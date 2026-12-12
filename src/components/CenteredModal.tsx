import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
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
  const tokens = useThemeTokens();

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: tokens.colors.scrim }]}>
        <Pressable style={styles.scrim} onPress={onClose} />
        <View style={[styles.centerWrap, { padding: tokens.spacing.xl }]} pointerEvents="box-none">
          <View
            style={[
              styles.card,
              tokens.elevation.shadow,
              {
                backgroundColor: tokens.colors.surface,
                borderColor: tokens.colors.line,
                borderRadius: tokens.radius.card,
              },
            ]}
          >
            <ScrollView
              bounces={false}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                padding: tokens.spacing.lg,
                gap: tokens.spacing.md,
              }}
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
  },
  scrim: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  centerWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    width: "100%",
    maxWidth: 360,
    maxHeight: "82%",
    borderWidth: 1,
    overflow: "hidden",
  },
});
