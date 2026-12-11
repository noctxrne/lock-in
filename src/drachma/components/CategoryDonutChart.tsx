import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useThemeTokens } from "@/theme";
import { formatCurrency, getCategoryMeta } from "../constants";
import { CurrencyCode, ExpenseCategory } from "../types";

export function CategoryDonutChart({
  items,
  totalAmount,
  currencyCode,
}: {
  items: Array<{ category: ExpenseCategory; amount: number; share: number }>;
  totalAmount: number;
  currencyCode: CurrencyCode;
}) {
  const tokens = useThemeTokens();
  const size = 156;
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const topItems = items.slice(0, 6);
  let cumulative = 0;

  return (
    <View style={[styles.container, { gap: tokens.spacing.lg }]}>
      <View style={styles.ringWrap}>
        <Svg width={size} height={size}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={tokens.colors.surfaceAlt}
            strokeWidth={strokeWidth}
            fill="none"
          />
          {totalAmount > 0
            ? topItems.map((item) => {
                const segmentLen = Math.max(2, item.share * circumference);
                const dashArray = `${segmentLen} ${circumference}`;
                const rotation = (cumulative / 1) * 360 - 90;
                cumulative += item.share;
                const meta = getCategoryMeta(item.category);
                return (
                  <Circle
                    key={item.category}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={meta.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={dashArray}
                    strokeLinecap="butt"
                    fill="none"
                    origin={`${size / 2}, ${size / 2}`}
                    rotation={rotation}
                  />
                );
              })
            : null}
        </Svg>
        <View style={styles.centerLabel}>
          <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>TOTAL</Text>
          <Text
            numberOfLines={1}
            style={[tokens.typography.heading, tokens.tabularNums, { color: tokens.colors.ink }]}
          >
            {formatCurrency(totalAmount, currencyCode)}
          </Text>
        </View>
      </View>

      <View style={[styles.legend, { gap: tokens.spacing.xs }]}>
        {topItems.map((item) => {
          const meta = getCategoryMeta(item.category);
          return (
            <View key={item.category} style={styles.legendRow}>
              <View style={[styles.legendLeft, { gap: tokens.spacing.sm }]}>
                <View style={[styles.dot, { backgroundColor: meta.color }]} />
                <Text numberOfLines={1} style={[tokens.typography.secondary, { color: tokens.colors.ink, flex: 1 }]}>
                  {item.category}
                </Text>
              </View>
              <Text style={[tokens.typography.secondaryMedium, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
                {Math.round(item.share * 100)}%
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
  },
  ringWrap: {
    width: 156,
    height: 156,
    alignItems: "center",
    justifyContent: "center",
  },
  centerLabel: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  legend: {
    flex: 1,
    minWidth: 150,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  legendLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
});
