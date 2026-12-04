import { Feather } from "@expo/vector-icons";
import { useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

export function ToastNotification() {
  const { state, dismissToast } = useAppContext();
  const { toasts } = state;
  const latest = toasts[0];
  const tokens = useThemeTokens(state.settings.darkMode);
  const darkMode = state.settings.darkMode;
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(-24)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!latest) {
      return;
    }
    translateY.setValue(-24);
    opacity.setValue(0);
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        tension: 110,
        friction: 12,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();
    const timeout = setTimeout(() => dismissToast(latest.id), 2500);
    return () => clearTimeout(timeout);
  }, [dismissToast, latest, opacity, translateY]);

  if (!latest) {
    return null;
  }

  const palette =
    latest.type === "success"
      ? { bg: tokens.colors.successContainer, fg: tokens.colors.onSuccessContainer, icon: "check-circle" as const, title: "Updated" }
      : latest.type === "warning"
        ? { bg: tokens.colors.warningContainer, fg: tokens.colors.onWarningContainer, icon: "alert-triangle" as const, title: "Check This" }
        : latest.type === "error"
          ? { bg: tokens.colors.errorContainer, fg: tokens.colors.onErrorContainer, icon: "x-circle" as const, title: "Something Went Wrong" }
          : { bg: tokens.colors.accentContainer, fg: tokens.colors.onAccentContainer, icon: "info" as const, title: "Notice" };

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          top: insets.top + 10,
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      <View
        style={[
          styles.container,
          {
            backgroundColor: darkMode ? tokens.colors.surfaceLow : tokens.colors.surfaceLowest,
            borderColor: tokens.colors.outlineVariant,
            borderRadius: tokens.radius.card,
            shadowColor: darkMode ? "#000000" : "#181C1C",
          },
        ]}
      >
        <View style={[styles.iconWrap, { backgroundColor: palette.bg, borderRadius: tokens.radius.sm }]}>
          <Feather name={palette.icon} size={16} color={palette.fg} />
        </View>
        <View style={styles.textWrap}>
          <Text style={[tokens.typography.badge, { color: tokens.colors.onSurface, fontSize: 13 }]}>{palette.title}</Text>
          <Text style={[tokens.typography.bodySm, { color: tokens.colors.onSurfaceVariant }]}>{latest.message}</Text>
        </View>
        <Pressable hitSlop={10} onPress={() => dismissToast(latest.id)} style={styles.closeButton}>
          <Feather name="x" size={16} color={tokens.colors.onSurfaceVariant} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 20,
  },
  container: {
    minHeight: 60,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  iconWrap: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  closeButton: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
});
