import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { Animated, LayoutChangeEvent, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppIcon, AppIconName } from "@/components/AppIcon";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useScreenHorizontalPadding, useThemeTokens } from "@/theme";
import { AppMode } from "../types";

const TopModeBarContext = createContext<boolean>(false);

export function useHasTopModeBar(): boolean {
  return useContext(TopModeBarContext);
}

export function TopModeBarProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}) {
  return <TopModeBarContext.Provider value={enabled}>{children}</TopModeBarContext.Provider>;
}

const MODE_ITEMS: ReadonlyArray<{ mode: AppMode; label: string; icon: AppIconName }> = [
  { mode: "lockin", label: "Lock-In", icon: "fingerprint" },
  { mode: "drachma", label: "Drachma", icon: "wallet-outline" },
];

export function AppModeBar({
  mode,
  onChangeMode,
}: {
  mode: AppMode;
  onChangeMode: (next: AppMode) => void;
}) {
  const tokens = useThemeTokens();
  const horizontalPadding = useScreenHorizontalPadding();
  const reducedMotion = useReducedMotion();
  const { width } = useWindowDimensions();
  const isCompactWidth = width < 360;

  const [trackWidth, setTrackWidth] = useState(0);
  const selectedIndex = mode === "drachma" ? 1 : 0;
  const translateX = useRef(new Animated.Value(0)).current;
  const hasMeasuredRef = useRef(false);

  const trackPadding = 3;
  const segmentWidth =
    trackWidth > trackPadding * 2 + 2 ? (trackWidth - trackPadding * 2 - 2) / MODE_ITEMS.length : 0;

  useEffect(() => {
    if (!segmentWidth) return;
    const targetX = selectedIndex * segmentWidth;
    if (!hasMeasuredRef.current || reducedMotion) {
      hasMeasuredRef.current = true;
      translateX.setValue(targetX);
      return;
    }
    Animated.timing(translateX, {
      toValue: targetX,
      duration: tokens.motion.state,
      easing: tokens.motion.easeOutCubic,
      useNativeDriver: true,
    }).start();
  }, [reducedMotion, segmentWidth, selectedIndex, tokens.motion.easeOutCubic, tokens.motion.state, translateX]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth > 0 && nextWidth !== trackWidth) {
      setTrackWidth(nextWidth);
    }
  };

  const activeItem = MODE_ITEMS[selectedIndex];

  return (
    <SafeAreaView
      edges={["top"]}
      style={{
        backgroundColor: tokens.colors.surface,
        borderBottomWidth: 1,
        borderBottomColor: tokens.colors.line,
      }}
    >
      <View
        style={[
          styles.row,
          {
            paddingHorizontal: horizontalPadding,
            paddingVertical: tokens.spacing.sm,
            gap: tokens.spacing.md,
          },
        ]}
      >
        {/* Brand identity indicator */}
        <View style={[styles.brandCluster, { gap: tokens.spacing.sm }]}>
          <View
            style={[
              styles.emblem,
              {
                backgroundColor: tokens.colors.brandTint,
                borderColor: tokens.colors.line,
                borderRadius: 8,
              },
            ]}
          >
            <AppIcon name={activeItem.icon} size="inline" color={tokens.colors.brand} />
          </View>
          {!isCompactWidth ? (
            <Text numberOfLines={1} style={[tokens.typography.secondaryMedium, { color: tokens.colors.inkMuted }]}>
              Workspace
            </Text>
          ) : null}
        </View>

        {/* Flat, crisp pill switcher */}
        <View
          accessibilityRole="tablist"
          accessibilityLabel="Workspace mode"
          onLayout={handleLayout}
          style={[
            styles.track,
            {
              backgroundColor: tokens.colors.surfaceAlt,
              borderColor: tokens.colors.line,
              borderRadius: tokens.radius.pill,
              padding: trackPadding,
            },
          ]}
        >
          {segmentWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.thumb,
                {
                  width: segmentWidth,
                  top: trackPadding,
                  bottom: trackPadding,
                  left: trackPadding,
                  backgroundColor: tokens.colors.surface,
                  borderColor: tokens.colors.lineStrong,
                  borderRadius: tokens.radius.pill,
                  transform: [{ translateX }],
                  ...(Platform.OS === "web"
                    ? ({ boxShadow: "0 1px 2px rgba(0, 0, 0, 0.04)" } as Record<string, unknown>)
                    : {
                        shadowColor: tokens.colors.shadowColor,
                        shadowOffset: { width: 0, height: 1 },
                        shadowOpacity: 0.04,
                        shadowRadius: 1,
                        elevation: 0,
                      }),
                },
              ]}
            />
          ) : null}

          {MODE_ITEMS.map((item) => {
            const selected = item.mode === mode;
            return (
              <Pressable
                key={item.mode}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={`${item.label} workspace`}
                hitSlop={4}
                onPress={() => onChangeMode(item.mode)}
                style={({ pressed }) => [
                  styles.segment,
                  {
                    opacity: pressed && !selected ? 0.7 : 1,
                  },
                ]}
              >
                <AppIcon
                  name={item.icon}
                  size="inline"
                  color={selected ? tokens.colors.brand : tokens.colors.inkMuted}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    tokens.typography.secondaryStrong,
                    {
                      color: selected ? tokens.colors.ink : tokens.colors.inkMuted,
                    },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 52,
  },
  brandCluster: {
    flexDirection: "row",
    alignItems: "center",
  },
  emblem: {
    width: 30,
    height: 30,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  track: {
    flex: 1,
    maxWidth: 236,
    height: 38,
    flexDirection: "row",
    alignItems: "center",
    position: "relative",
    overflow: "hidden",
    borderWidth: 1,
  },
  thumb: {
    position: "absolute",
    borderWidth: 1,
  },
  segment: {
    flex: 1,
    height: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 8,
  },
});
