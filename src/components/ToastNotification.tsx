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

  const color =
    latest.type === "success"
      ? tokens.colors.success
      : latest.type === "warning"
        ? tokens.colors.warning
        : latest.type === "error"
          ? tokens.colors.danger
          : tokens.colors.accent;
  const iconName =
    latest.type === "success"
      ? "check-circle"
      : latest.type === "warning"
        ? "alert-triangle"
        : latest.type === "error"
          ? "x-circle"
          : "info";
  const title =
    latest.type === "success"
      ? "Updated"
      : latest.type === "warning"
        ? "Check This"
        : latest.type === "error"
          ? "Something Went Wrong"
          : "Notice";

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
            backgroundColor: tokens.colors.background.secondary,
            borderColor: tokens.colors.border,
            shadowColor: state.settings.darkMode ? "#000000" : "rgba(17,17,17,0.22)",
          },
        ]}
      >
        <View style={[styles.iconWrap, { backgroundColor: `${color}22` }]}>
          <Feather name={iconName} size={16} color={color} />
        </View>
        <View style={styles.textWrap}>
          <Text style={[styles.title, { color: tokens.colors.text.primary }]}>{title}</Text>
          <Text style={[styles.message, { color: tokens.colors.text.secondary }]}>{latest.message}</Text>
        </View>
        <Pressable hitSlop={10} onPress={() => dismissToast(latest.id)} style={styles.closeButton}>
          <Feather name="x" size={16} color={tokens.colors.text.secondary} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 14,
    right: 14,
    zIndex: 20,
  },
  container: {
    minHeight: 62,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  textWrap: {
    flex: 1,
    gap: 1,
  },
  title: {
    fontSize: 13,
    fontWeight: "700",
  },
  message: {
    fontSize: 13,
    lineHeight: 18,
  },
  closeButton: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
});
