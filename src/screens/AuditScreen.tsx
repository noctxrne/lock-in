import { useEffect, useMemo, useState } from "react";
import { Platform, SectionList, StyleSheet, Text, View } from "react-native";
import { AuditRow, classifyAuditEvent, formatAuditDetailRows } from "@/components/AuditRow";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { ListRow } from "@/components/ListRow";
import { Screen } from "@/components/Screen";
import { SegmentedControl } from "@/components/SegmentedControl";
import { useAppContext } from "@/context/AppContext";
import { getSessions } from "@/db/sessions";
import { useScreenHorizontalPadding, useThemeTokens } from "@/theme";
import { AuditLogRecord } from "@/types";
import { formatDateTime, formatDayMonthLabel, formatHoursMinutes, getLocalDateParts, getMonthKey } from "@/utils/formatters";

type FilterTab = "All" | "Punches" | "Leave" | "Edits";
type RangeFilter = "This week" | "This month" | "All time";

const PAGE_SIZE = 200;

function getWeekStartKey(reference = new Date()): string {
  const local = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const sundayIdx = local.getDay();
  const mondayOffset = sundayIdx === 0 ? -6 : 1 - sundayIdx;
  local.setDate(local.getDate() + mondayOffset);
  const parts = getLocalDateParts(local);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function AuditScreen() {
  const { state } = useAppContext();
  const tokens = useThemeTokens();
  const horizontalPadding = useScreenHorizontalPadding();

  const [filterTab, setFilterTab] = useState<FilterTab>("All");
  const [rangeFilter, setRangeFilter] = useState<RangeFilter>("This week");
  const [rangeSheetVisible, setRangeSheetVisible] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<AuditLogRecord | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [workedByDate, setWorkedByDate] = useState<Map<string, number>>(() => new Map());

  useEffect(() => {
    let active = true;
    void getSessions()
      .then((sessions) => {
        if (!active) {
          return;
        }
        const map = new Map<string, number>();
        for (const session of sessions) {
          if (session.is_primary === 1) {
            map.set(session.date, session.working_hours_sec);
          }
        }
        setWorkedByDate(map);
      })
      .catch(() => {
        // Keep existing map if query fails
      });
    return () => {
      active = false;
    };
  }, [state.sessions, state.auditLogs]);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [filterTab, rangeFilter]);

  const weekStartKey = getWeekStartKey();
  const currentMonthKey = getMonthKey();

  const filteredLogs = useMemo(() => {
    return state.auditLogs.filter((item) => {
      const dateKey = item.timestamp.slice(0, 10);
      if (rangeFilter === "This week" && dateKey < weekStartKey) {
        return false;
      }
      if (rangeFilter === "This month" && !dateKey.startsWith(currentMonthKey)) {
        return false;
      }
      if (filterTab === "All") {
        return true;
      }
      return classifyAuditEvent(item).category === filterTab;
    });
  }, [currentMonthKey, filterTab, rangeFilter, state.auditLogs, weekStartKey]);

  const pagedLogs = useMemo(
    () => filteredLogs.slice(0, visibleLimit),
    [filteredLogs, visibleLimit],
  );

  const sections = useMemo(() => {
    const groups = new Map<string, AuditLogRecord[]>();
    for (const item of pagedLogs) {
      const dateKey = item.timestamp.slice(0, 10);
      const bucket = groups.get(dateKey) ?? [];
      bucket.push(item);
      groups.set(dateKey, bucket);
    }

    return [...groups.entries()].map(([dateKey, data]) => {
      const totalSec = workedByDate.get(dateKey) ?? 0;
      return {
        dateKey,
        title: formatDayMonthLabel(dateKey),
        totalLabel: totalSec > 0 ? formatHoursMinutes(totalSec) : null,
        data,
      };
    });
  }, [pagedLogs, workedByDate]);

  const hasFiltersActive = filterTab !== "All" || rangeFilter !== "All time";
  const selectedClassification = selectedEvent ? classifyAuditEvent(selectedEvent) : null;
  const selectedDetailRows = selectedEvent ? formatAuditDetailRows(selectedEvent) : [];

  return (
    <Screen
      title="Activity"
      rightAction={{
        kind: "text",
        label: rangeFilter,
        icon: "chevron-down",
        accessibilityLabel: `Date range filter: ${rangeFilter}`,
        onPress: () => setRangeSheetVisible(true),
      }}
      scroll={false}
    >
      <View
        style={{
          paddingHorizontal: horizontalPadding,
          paddingTop: tokens.spacing.md,
          paddingBottom: tokens.spacing.md,
          backgroundColor: tokens.colors.bg,
        }}
      >
        <SegmentedControl
          options={["All", "Punches", "Leave", "Edits"]}
          value={filterTab}
          onChange={setFilterTab}
        />
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(item) => String(item.id)}
        stickySectionHeadersEnabled
        renderSectionHeader={({ section }) => (
          <View
            style={[
              styles.sectionHeader,
              {
                height: tokens.sizes.stickySectionHeader,
                paddingHorizontal: horizontalPadding,
                backgroundColor: tokens.colors.surfaceAlt,
              },
            ]}
          >
            <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>
              {section.title}
            </Text>
            {section.totalLabel ? (
              <Text style={[tokens.typography.label, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
                {section.totalLabel}
              </Text>
            ) : null}
          </View>
        )}
        renderItem={({ item, index, section }) => (
          <AuditRow
            item={item}
            showDivider={index < section.data.length - 1}
            onOpenDetail={setSelectedEvent}
          />
        )}
        ListEmptyComponent={
          <View style={{ paddingHorizontal: horizontalPadding, paddingTop: tokens.spacing["2xl"] }}>
            <EmptyState
              icon="history"
              heading={state.auditLogs.length === 0 ? "No activity yet" : "No matching activity"}
              body={
                state.auditLogs.length === 0
                  ? "Punches, breaks, leaves, and session edits will appear here."
                  : "No events match the active date range and category filter."
              }
              actionLabel={hasFiltersActive && state.auditLogs.length > 0 ? "Show all activity" : undefined}
              onAction={
                hasFiltersActive && state.auditLogs.length > 0
                  ? () => {
                      setFilterTab("All");
                      setRangeFilter("All time");
                    }
                  : undefined
              }
            />
          </View>
        }
        ListFooterComponent={
          pagedLogs.length < filteredLogs.length ? (
            <View style={{ padding: tokens.spacing.lg }}>
              <Button
                label={`Load more (${filteredLogs.length - pagedLogs.length} remaining)`}
                variant="ghost"
                size="compact"
                onPress={() => setVisibleLimit((current) => current + PAGE_SIZE)}
              />
            </View>
          ) : null
        }
        onEndReached={() => {
          if (pagedLogs.length < filteredLogs.length) {
            setVisibleLimit((current) => current + PAGE_SIZE);
          }
        }}
        onEndReachedThreshold={0.4}
        contentContainerStyle={{ paddingBottom: tokens.spacing.xl, flexGrow: 1 }}
        initialNumToRender={20}
        maxToRenderPerBatch={20}
        windowSize={7}
        removeClippedSubviews={Platform.OS === "android"}
        showsVerticalScrollIndicator={false}
      />

      {/* Range filter sheet */}
      <BottomSheet visible={rangeSheetVisible} onClose={() => setRangeSheetVisible(false)}>
        <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>Time range</Text>
        <View
          style={[
            styles.sheetCard,
            {
              borderColor: tokens.colors.line,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          {(["This week", "This month", "All time"] as RangeFilter[]).map((option, index) => (
            <ListRow
              key={option}
              title={option}
              leadingDotColor={rangeFilter === option ? tokens.colors.brand : tokens.colors.lineStrong}
              trailing={
                rangeFilter === option ? (
                  <Text style={[tokens.typography.secondaryStrong, { color: tokens.colors.brand }]}>
                    Active
                  </Text>
                ) : undefined
              }
              showDivider={index < 2}
              dividerInset={tokens.spacing.lg}
              onPress={() => {
                setRangeFilter(option);
                setRangeSheetVisible(false);
              }}
            />
          ))}
        </View>
      </BottomSheet>

      {/* Event detail sheet */}
      <BottomSheet visible={Boolean(selectedEvent)} onClose={() => setSelectedEvent(null)}>
        {selectedEvent && selectedClassification ? (
          <View style={{ gap: tokens.spacing.md }}>
            <View style={styles.detailHeader}>
              <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>
                {selectedClassification.title}
              </Text>
              <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
                {formatDateTime(selectedEvent.timestamp)}
              </Text>
            </View>

            <View
              style={[
                styles.sheetCard,
                {
                  borderColor: tokens.colors.line,
                  borderRadius: tokens.radius.card,
                },
              ]}
            >
              {selectedDetailRows.map((row, index) => (
                <ListRow
                  key={`${row.label}-${index}`}
                  title={row.label}
                  subtitle={row.value}
                  showDivider={index < selectedDetailRows.length - 1}
                  dividerInset={tokens.spacing.lg}
                />
              ))}
            </View>

            <Button label="Close" variant="secondary" fullWidth onPress={() => setSelectedEvent(null)} />
          </View>
        ) : null}
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sheetCard: {
    borderWidth: 1,
    overflow: "hidden",
  },
  detailHeader: {
    gap: 2,
  },
});
