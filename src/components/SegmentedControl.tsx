import { useEffect, useRef, useState } from "react";
import { Animated, LayoutChangeEvent, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useThemeTokens } from "@/theme";

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  compact = false,
}: {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  compact?: boolean;
}) {
  const tokens = useThemeTokens();
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const selectedIndex = Math.max(0, options.indexOf(value));
  const translateX = useRef(new Animated.Value(0)).current;
  const hasMeasuredRef = useRef(false);

  const trackPadding = 3;
  const segmentWidth =
    trackWidth > trackPadding * 2 + 2 && options.length > 0
      ? (trackWidth - trackPadding * 2 - 2) / options.length
      : 0;

  useEffect(() => {
    if (!segmentWidth) {
      return;
    }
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

  return (
    <View
      accessibilityRole="tablist"
      onLayout={handleLayout}
      style={[
        styles.track,
        {
          height: tokens.sizes.segmentedHeight,
          backgroundColor: tokens.colors.surfaceAlt,
          borderColor: tokens.colors.line,
          borderRadius: tokens.radius.control,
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
              borderRadius: Math.max(4, tokens.radius.control - trackPadding),
              transform: [{ translateX }],
              ...(Platform.OS === "web"
                ? ({ boxShadow: "0 1px 2px rgba(0, 0, 0, 0.04)" } as Record<string, unknown>)
                : {
                    shadowColor: tokens.colors.shadowColor,
                    shadowOffset: { width: 0, height: 1 },
                    shadowOpacity: 0.04,
                    shadowRadius: 2,
                    elevation: 0,
                  }),
            },
          ]}
        />
      ) : null}

      {options.map((option) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={option}
            hitSlop={tokens.spacing.xs}
            onPress={() => onChange(option)}
            style={({ pressed }) => [
              styles.segment,
              {
                minHeight: tokens.sizes.touchMin,
                marginVertical: -tokens.spacing.xs,
                paddingHorizontal: compact ? tokens.spacing.xs : tokens.spacing.xs,
                opacity: pressed && !selected ? 0.72 : 1,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[
                tokens.typography.secondaryStrong,
                {
                  color: selected ? tokens.colors.ink : tokens.colors.inkMuted,
                },
              ]}
            >
              {option}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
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
    alignItems: "center",
    justifyContent: "center",
  },
});
