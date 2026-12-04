import { PropsWithChildren } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppHeader, HeaderRightAction } from "@/components/AppHeader";
import { useScreenHorizontalPadding, useThemeTokens } from "@/theme";

export function Screen({
  children,
  title,
  subtitle,
  rightAction,
  scroll = true,
  contentStyle,
}: PropsWithChildren<{
  title?: string;
  subtitle?: string;
  rightAction?: HeaderRightAction;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}>) {
  const tokens = useThemeTokens();
  const horizontalPadding = useScreenHorizontalPadding();

  const content = scroll ? (
    <ScrollView
      contentContainerStyle={[
        {
          paddingHorizontal: horizontalPadding,
          paddingTop: tokens.spacing.lg,
          paddingBottom: tokens.spacing.xl,
          gap: tokens.spacing.sectionGap,
        },
        contentStyle,
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.nonScrollContent, contentStyle]}>{children}</View>
  );

  return (
    <SafeAreaView edges={["top"]} style={[styles.safeArea, { backgroundColor: tokens.colors.bg }]}>
      {title ? <AppHeader title={title} subtitle={subtitle} rightAction={rightAction} /> : null}
      <KeyboardAvoidingView
        style={styles.safeArea}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={tokens.spacing.md}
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
  nonScrollContent: {
    flex: 1,
  },
});
