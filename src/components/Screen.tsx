import { PropsWithChildren } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppHeader } from "@/components/AppHeader";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

export function Screen({
  children,
  title,
  scroll = true,
  contentStyle,
}: PropsWithChildren<{ title?: string; scroll?: boolean; contentStyle?: StyleProp<ViewStyle> }>) {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const content = scroll ? (
    <ScrollView
      contentContainerStyle={[styles.content, contentStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.content, styles.nonScrollContent, contentStyle]}>{children}</View>
  );

  return (
    <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: tokens.colors.surface }]}>
      {title ? <AppHeader title={title} /> : null}
      <KeyboardAvoidingView
        style={styles.safeArea}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={12}
      >
        {content}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 16,
  },
  nonScrollContent: {
    flex: 1,
  },
});
