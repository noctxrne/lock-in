import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

export function BottomSheet({
  visible,
  onClose,
  dismissible = true,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  dismissible?: boolean;
  children: React.ReactNode;
}) {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const insets = useSafeAreaInsets();
  const darkMode = state.settings.darkMode;

  return (
    <Modal animationType="slide" transparent visible={visible} onRequestClose={dismissible ? onClose : undefined}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={12}
      >
        <Pressable style={styles.scrim} onPress={dismissible ? onClose : undefined} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: darkMode ? tokens.colors.surfaceLow : tokens.colors.surfaceLowest,
              borderColor: tokens.colors.outlineVariant,
              borderTopLeftRadius: tokens.radius.sheet,
              borderTopRightRadius: tokens.radius.sheet,
              paddingBottom: 16 + insets.bottom,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: tokens.colors.outlineVariant }]} />
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  scrim: {
    flex: 1,
    backgroundColor: "rgba(11, 15, 14, 0.45)",
  },
  sheet: {
    borderWidth: 1,
    borderBottomWidth: 0,
    padding: 16,
    gap: 16,
    maxHeight: "88%",
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    alignSelf: "center",
  },
});
