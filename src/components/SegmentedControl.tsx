import { useEffect, useRef, useState } from "react";
import { Animated, LayoutChangeEvent, Pressable, StyleSheet, Text, View } from "react-native";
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

  const trackPadding = tokens.spacing.xs;
  const segmentWidth =
    trackWidth > trackPadding * 2 && options.length > 0
      ? (trackWidth - trackPadding * 2) / options.length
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
            tokens.elevation.shadow,
            {
              width: segmentWidth,
              top: trackPadding,
              bottom: trackPadding,
              left: trackPadding,
              backgroundColor: tokens.colors.surface,
              borderRadius: tokens.radius.control,
              transform: [{ translateX }],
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
    overflow: "visible",
  },
  thumb: {
    position: "absolute",
  },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
