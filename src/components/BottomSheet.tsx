import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "@/hooks/useReducedMotion";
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
  const tokens = useThemeTokens();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  return (
    <Modal
      animationType={reducedMotion ? "fade" : "slide"}
      transparent
      visible={visible}
      onRequestClose={dismissible ? onClose : undefined}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={tokens.spacing.md}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close sheet"
          style={[styles.scrim, { backgroundColor: tokens.colors.scrim }]}
          onPress={dismissible ? onClose : undefined}
        />
        <View
          style={[
            styles.sheet,
            tokens.elevation.shadow,
            {
              backgroundColor: tokens.colors.surface,
              borderTopColor: tokens.colors.line,
              borderTopLeftRadius: tokens.radius.sheet,
              borderTopRightRadius: tokens.radius.sheet,
              paddingHorizontal: tokens.spacing.lg,
              paddingTop: tokens.spacing.md,
              paddingBottom: Math.max(tokens.spacing.lg, insets.bottom + tokens.spacing.lg),
              gap: tokens.spacing.lg,
            },
          ]}
        >
          <View
            style={[
              styles.handle,
              {
                width: tokens.sizes.sheetHandleWidth,
                height: tokens.sizes.sheetHandleHeight,
                borderRadius: tokens.radius.pill,
                backgroundColor: tokens.colors.lineStrong,
              },
            ]}
          />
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
  },
  sheet: {
    borderTopWidth: 1,
    maxHeight: "88%",
  },
  handle: {
    alignSelf: "center",
  },
});
