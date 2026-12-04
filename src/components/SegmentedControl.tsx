import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: T[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const darkMode = state.settings.darkMode;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: tokens.colors.surfaceContainer,
          borderColor: tokens.colors.outlineVariant,
        },
      ]}
    >
      {options.map((option) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            onPress={() => onChange(option)}
            style={[
              styles.segment,
              {
                backgroundColor: selected
                  ? darkMode
                    ? tokens.colors.surfaceHigh
                    : tokens.colors.surfaceLowest
                  : "transparent",
              },
              selected ? styles.selectedShadow : null,
            ]}
          >
            <Text
              style={[
                tokens.typography.label,
                {
                  color: selected ? tokens.colors.primary : tokens.colors.onSurfaceVariant,
                  fontWeight: selected ? "700" : "600",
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
  container: {
    flexDirection: "row",
    borderRadius: 999,
    borderWidth: 1,
    padding: 4,
    minHeight: 46,
  },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 999,
  },
  selectedShadow: {
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
});
