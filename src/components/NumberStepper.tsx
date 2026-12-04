import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { useThemeTokens } from "@/theme";
import { AppIcon } from "./AppIcon";

export function NumberStepper({
  valueText,
  numericValue,
  onChangeText,
  onStep,
  min = 0,
  max = 999,
  step = 1,
  decimal = false,
  label,
  hasError = false,
}: {
  valueText: string;
  numericValue: number;
  onChangeText: (text: string) => void;
  onStep: (nextValue: number) => void;
  min?: number;
  max?: number;
  step?: number;
  decimal?: boolean;
  label: string;
  hasError?: boolean;
}) {
  const tokens = useThemeTokens();

  const canDecrease = numericValue > min;
  const canIncrease = numericValue < max;

  const handleDecrease = () => {
    const next = Math.max(min, Math.round((numericValue - step) * 100) / 100);
    onStep(next);
  };

  const handleIncrease = () => {
    const next = Math.min(max, Math.round((numericValue + step) * 100) / 100);
    onStep(next);
  };

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Decrease ${label}`}
        accessibilityState={{ disabled: !canDecrease }}
        disabled={!canDecrease}
        hitSlop={tokens.spacing.xs}
        onPress={handleDecrease}
        style={[
          styles.hitArea,
          {
            width: tokens.sizes.touchMin,
            height: tokens.sizes.touchMin,
            marginHorizontal: -tokens.spacing.xs,
          },
        ]}
      >
        {({ pressed }) => (
          <View
            style={[
              styles.stepperButton,
              {
                width: tokens.sizes.stepperButton,
                height: tokens.sizes.stepperButton,
                borderRadius: tokens.radius.control,
                backgroundColor: pressed ? tokens.colors.line : tokens.colors.surfaceAlt,
                borderColor: tokens.colors.line,
                opacity: canDecrease ? 1 : 0.4,
              },
            ]}
          >
            <AppIcon name="minus" size="inline" color={tokens.colors.ink} />
          </View>
        )}
      </Pressable>

      <TextInput
        accessibilityLabel={label}
        value={valueText}
        onChangeText={onChangeText}
        keyboardType={decimal ? "decimal-pad" : "number-pad"}
        selectTextOnFocus
        selectionColor={tokens.colors.brand}
        style={[
          styles.input,
          tokens.typography.heading,
          tokens.tabularNums,
          {
            color: hasError ? tokens.colors.danger : tokens.colors.ink,
            minHeight: tokens.sizes.touchMin,
            minWidth: tokens.sizes.stepperButton,
          },
        ]}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Increase ${label}`}
        accessibilityState={{ disabled: !canIncrease }}
        disabled={!canIncrease}
        hitSlop={tokens.spacing.xs}
        onPress={handleIncrease}
        style={[
          styles.hitArea,
          {
            width: tokens.sizes.touchMin,
            height: tokens.sizes.touchMin,
            marginHorizontal: -tokens.spacing.xs,
          },
        ]}
      >
        {({ pressed }) => (
          <View
            style={[
              styles.stepperButton,
              {
                width: tokens.sizes.stepperButton,
                height: tokens.sizes.stepperButton,
                borderRadius: tokens.radius.control,
                backgroundColor: pressed ? tokens.colors.line : tokens.colors.surfaceAlt,
                borderColor: tokens.colors.line,
                opacity: canIncrease ? 1 : 0.4,
              },
            ]}
          >
            <AppIcon name="plus" size="inline" color={tokens.colors.ink} />
          </View>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  hitArea: {
    alignItems: "center",
    justifyContent: "center",
  },
  stepperButton: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  input: {
    maxWidth: 48,
    textAlign: "center",
    paddingHorizontal: 2,
  },
});
