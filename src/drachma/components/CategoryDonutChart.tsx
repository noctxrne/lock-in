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
  const size = 152;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const topItems = items.slice(0, 6);
  const gapPx = topItems.length > 1 ? 2 : 0;
  let cumulative = 0;

  return (
    <View style={[styles.container, { gap: tokens.spacing.lg }]}>
      <View style={[styles.ringWrap, { width: size, height: size }]}>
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
                const rawLen = item.share * circumference;
                const segmentLen = Math.max(2, rawLen > gapPx + 2 ? rawLen - gapPx : rawLen);
                const dashArray = `${segmentLen} ${circumference}`;
                const rotation = cumulative * 360 - 90;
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
        <View style={[styles.centerLabel, { maxWidth: size - strokeWidth * 2 - 16 }]}>
          <Text style={[tokens.typography.micro, styles.centerEyebrow, { color: tokens.colors.inkMuted }]}>
            TOTAL
          </Text>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            style={[tokens.typography.heading, tokens.tabularNums, { color: tokens.colors.ink }]}
          >
            {formatCurrency(totalAmount, currencyCode)}
          </Text>
        </View>
      </View>

      <View style={[styles.legend, { gap: tokens.spacing.sm }]}>
        {topItems.map((item) => {
          const meta = getCategoryMeta(item.category);
          const pct = Math.round(item.share * 100);
          return (
            <View key={item.category} style={styles.legendRow}>
              <View style={[styles.legendLeft, { gap: tokens.spacing.sm }]}>
                <View style={[styles.dot, { backgroundColor: meta.color }]} />
                <Text numberOfLines={1} style={[tokens.typography.secondary, { color: tokens.colors.ink, flex: 1 }]}>
                  {item.category}
                </Text>
              </View>
              <Text
                style={[
                  tokens.typography.secondaryStrong,
                  tokens.tabularNums,
                  styles.legendPct,
                  { color: tokens.colors.ink },
                ]}
              >
                {pct}%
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
    justifyContent: "center",
    flexWrap: "wrap",
  },
  ringWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  centerLabel: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  centerEyebrow: {
    letterSpacing: 0.6,
  },
  legend: {
    flex: 1,
    minWidth: 160,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  legendLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    minWidth: 0,
  },
  legendPct: {
    minWidth: 38,
    textAlign: "right",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    flexShrink: 0,
  },
});
