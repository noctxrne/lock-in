import { useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppContext } from "@/context/AppContext";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useThemeTokens } from "@/theme";
import { AppIcon } from "./AppIcon";

export function ToastNotification() {
  const { state, dismissToast } = useAppContext();
  const { toasts } = state;
  const visibleToasts = toasts.slice(0, 2);
  const latest = visibleToasts[0];
  const tokens = useThemeTokens();
  const reducedMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!latest) {
      return;
    }
    opacity.setValue(0);
    if (reducedMotion) {
      translateY.setValue(0);
      Animated.timing(opacity, {
        toValue: 1,
        duration: tokens.motion.micro,
        easing: tokens.motion.easeOutCubic,
        useNativeDriver: true,
      }).start();
    } else {
      translateY.setValue(-16);
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: 0,
          duration: tokens.motion.state,
          easing: tokens.motion.easeOutCubic,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: tokens.motion.micro,
          easing: tokens.motion.easeOutCubic,
          useNativeDriver: true,
        }),
      ]).start();
    }

    const timeout = setTimeout(() => dismissToast(latest.id), 2500);
    return () => clearTimeout(timeout);
  }, [dismissToast, latest, opacity, reducedMotion, tokens.motion.easeOutCubic, tokens.motion.micro, tokens.motion.state, translateY]);

  if (visibleToasts.length === 0) {
    return null;
  }

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          top: insets.top + tokens.spacing.sm,
          left: tokens.spacing.lg,
          right: tokens.spacing.lg,
          gap: tokens.spacing.xs,
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      {visibleToasts.map((toast) => {
        const accentColor =
          toast.type === "success"
            ? tokens.colors.brand
            : toast.type === "warning"
              ? tokens.colors.accentAmber
              : toast.type === "error"
                ? tokens.colors.danger
                : tokens.colors.accentBlue;

        const iconName =
          toast.type === "success"
            ? "check-circle-outline"
            : toast.type === "warning"
              ? "alert-circle-outline"
              : toast.type === "error"
                ? "close-circle-outline"
                : "information-outline";

        return (
          <View
            key={toast.id}
            style={[
              styles.container,
              tokens.elevation.shadow,
              {
                backgroundColor: tokens.colors.surface,
                borderColor: tokens.colors.line,
                borderRadius: tokens.radius.card,
                paddingHorizontal: tokens.spacing.md,
                paddingVertical: tokens.spacing.md,
                gap: tokens.spacing.md,
              },
            ]}
          >
            <AppIcon name={iconName} size="inline" color={accentColor} />
            <Text
              numberOfLines={2}
              style={[tokens.typography.secondaryMedium, { color: tokens.colors.ink, flex: 1 }]}
            >
              {toast.message}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss notification"
              onPress={() => dismissToast(toast.id)}
              style={({ pressed }) => [
                styles.closeButton,
                {
                  minWidth: tokens.sizes.touchMin,
                  minHeight: tokens.sizes.touchMin,
                  opacity: pressed ? 0.6 : 1,
                },
              ]}
            >
              <AppIcon name="close" size="inline" color={tokens.colors.inkMuted} />
            </Pressable>
          </View>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    zIndex: 20,
  },
  container: {
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  closeButton: {
    alignItems: "center",
    justifyContent: "center",
    marginRight: -8,
  },
});
