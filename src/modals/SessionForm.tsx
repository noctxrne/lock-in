import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { TimeField } from "@/components/TimeField";
import { useThemeTokens } from "@/theme";
import { SessionWithBreaks } from "@/types";
import { formatDateLabel, getTodayDateKey } from "@/utils/formatters";

type BreakDraft = {
  id?: number;
  break_in: string;
  break_out: string | null;
};

export function SessionForm({
  visible,
  title,
  mode,
  date,
  session,
  onCancel,
  onSave,
  onDelete,
  onSetPrimary,
}: {
  visible: boolean;
  title: string;
  mode: "create" | "edit";
  date: string;
  session?: SessionWithBreaks | null;
  onCancel: () => void;
  onSave: (payload: {
    punchIn: string;
    punchOut: string | null;
    breaks: BreakDraft[];
    makeActive?: boolean;
  }) => void;
  onDelete?: () => void;
  onSetPrimary?: () => void;
}) {
  const tokens = useThemeTokens();
  const defaultPunchIn = `${date}T09:00:00`;
  const defaultPunchOut = `${date}T18:00:00`;
  const [punchIn, setPunchIn] = useState(defaultPunchIn);
  const [punchOut, setPunchOut] = useState<string | null>(defaultPunchOut);
  const [breaks, setBreaks] = useState<BreakDraft[]>([]);
  const [makeActive, setMakeActive] = useState(false);

  useEffect(() => {
    if (session) {
      setPunchIn(session.punch_in ?? defaultPunchIn);
      setPunchOut(session.punch_out);
      setBreaks(session.breaks.map((item) => ({ id: item.id, break_in: item.break_in, break_out: item.break_out })));
      setMakeActive(!session.punch_out);
      return;
    }
    setPunchIn(defaultPunchIn);
    setPunchOut(defaultPunchOut);
    setBreaks([]);
    setMakeActive(false);
  }, [defaultPunchIn, defaultPunchOut, session, visible]);

  const canAddBreak = breaks.length < 6;
  const formattedDate = useMemo(() => formatDateLabel(date), [date]);
  const allowMakeActive = date === getTodayDateKey();

  const toggleActiveState = () => {
    setMakeActive((current) => {
      const next = !current;
      setPunchOut((existing) => {
        if (next) {
          return null;
        }
        return existing ?? session?.punch_out ?? defaultPunchOut;
      });
      return next;
    });
  };

  return (
    <BottomSheet visible={visible} onClose={onCancel}>
      <View style={styles.headerBlock}>
        <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>{title}</Text>
        <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
          {formattedDate}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={{ gap: tokens.spacing.lg, paddingBottom: tokens.spacing.md }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={{ gap: tokens.spacing.md }}>
          <View style={[styles.punchInRow, { gap: tokens.spacing.sm }]}>
            <View style={styles.flexOne}>
              <TimeField label="Punch in" value={punchIn} onChange={setPunchIn} />
            </View>
            {allowMakeActive ? (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: makeActive }}
                accessibilityLabel="Keep session active"
                onPress={toggleActiveState}
                style={({ pressed }) => [
                  styles.activeToggle,
                  {
                    minHeight: tokens.sizes.touchMin,
                    paddingHorizontal: tokens.spacing.md,
                    borderRadius: tokens.radius.control,
                    backgroundColor: makeActive
                      ? tokens.colors.brandTint
                      : pressed
                        ? tokens.colors.line
                        : tokens.colors.surfaceAlt,
                  },
                ]}
              >
                <Text
                  style={[
                    tokens.typography.secondaryStrong,
                    { color: makeActive ? tokens.colors.brand : tokens.colors.inkMuted },
                  ]}
                >
                  Active
                </Text>
              </Pressable>
            ) : null}
          </View>

          <TimeField label="Punch out" value={punchOut} onChange={setPunchOut} disabled={makeActive} />
        </View>

        <View style={[styles.divider, { backgroundColor: tokens.colors.line }]} />

        <View style={{ gap: tokens.spacing.md }}>
          <View style={styles.breaksHeader}>
            <Text style={[tokens.typography.label, styles.uppercaseEyebrow, { color: tokens.colors.inkMuted }]}>
              Breaks
            </Text>
            <Button
              label="Add break"
              variant="ghost"
              size="compact"
              icon="plus"
              disabled={!canAddBreak}
              onPress={() =>
                setBreaks((current) => [
                  ...current,
                  {
                    break_in: punchIn,
                    break_out: makeActive ? null : punchOut,
                  },
                ])
              }
            />
          </View>

          {breaks.length === 0 ? (
            <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
              No breaks added for this session.
            </Text>
          ) : (
            breaks.map((breakItem, index) => (
              <View key={`${breakItem.id ?? index}`} style={{ gap: tokens.spacing.sm }}>
                <View style={styles.breakHeaderRow}>
                  <Text style={[tokens.typography.secondaryStrong, { color: tokens.colors.ink }]}>
                    Break {index + 1}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove break ${index + 1}`}
                    onPress={() => setBreaks((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                    style={({ pressed }) => [
                      styles.removeBreakBtn,
                      {
                        minHeight: tokens.sizes.touchMin,
                        paddingHorizontal: tokens.spacing.sm,
                        borderRadius: tokens.radius.control,
                        backgroundColor: pressed ? tokens.colors.dangerTint : "transparent",
                      },
                    ]}
                  >
                    <AppIcon name="trash-can-outline" size="inline" color={tokens.colors.danger} />
                    <Text style={[tokens.typography.secondaryStrong, { color: tokens.colors.danger }]}>
                      Remove
                    </Text>
                  </Pressable>
                </View>

                <View style={[styles.breakPair, { gap: tokens.spacing.sm }]}>
                  <View style={styles.flexOne}>
                    <TimeField
                      label="Start"
                      value={breakItem.break_in}
                      onChange={(next) =>
                        setBreaks((current) =>
                          current.map((item, itemIndex) => (itemIndex === index ? { ...item, break_in: next } : item)),
                        )
                      }
                    />
                  </View>
                  <View style={styles.flexOne}>
                    <TimeField
                      label="End"
                      value={breakItem.break_out}
                      pickerBaseValue={breakItem.break_in}
                      onChange={(next) =>
                        setBreaks((current) =>
                          current.map((item, itemIndex) => (itemIndex === index ? { ...item, break_out: next } : item)),
                        )
                      }
                    />
                  </View>
                </View>

                {index < breaks.length - 1 ? (
                  <View style={[styles.divider, { backgroundColor: tokens.colors.line, marginTop: tokens.spacing.xs }]} />
                ) : null}
              </View>
            ))
          )}
        </View>

        {mode === "edit" && (onSetPrimary || onDelete) ? (
          <>
            <View style={[styles.divider, { backgroundColor: tokens.colors.line }]} />
            <View style={{ gap: tokens.spacing.xs }}>
              {onSetPrimary ? (
                <Button label="Set as primary session" variant="secondary" icon="target" onPress={onSetPrimary} />
              ) : null}
              {onDelete ? (
                <Button label="Delete session" variant="dangerText" icon="trash-can-outline" onPress={onDelete} />
              ) : null}
            </View>
          </>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { gap: tokens.spacing.sm }]}>
        <Button label="Cancel" variant="secondary" flex onPress={onCancel} />
        <Button
          label={mode === "create" ? "Save entry" : "Save changes"}
          variant="primary"
          flex
          onPress={() =>
            onSave({
              punchIn,
              punchOut: makeActive ? null : punchOut,
              breaks,
              makeActive,
            })
          }
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  headerBlock: {
    gap: 2,
  },
  flexOne: {
    flex: 1,
  },
  punchInRow: {
    flexDirection: "row",
    alignItems: "flex-end",
  },
  activeToggle: {
    alignItems: "center",
    justifyContent: "center",
  },
  divider: {
    height: 1,
    width: "100%",
  },
  breaksHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  uppercaseEyebrow: {
    textTransform: "uppercase",
  },
  breakHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  removeBreakBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  breakPair: {
    flexDirection: "row",
  },
  footer: {
    flexDirection: "row",
  },
});
