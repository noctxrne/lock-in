import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SessionWithBreaks } from "@/types";
import { BottomSheet } from "@/components/BottomSheet";
import { PunchButton } from "@/components/PunchButton";
import { TimePicker } from "@/components/TimePicker";
import { useAppContext } from "@/context/AppContext";
import { useThemeTokens } from "@/theme";
import { getTodayDateKey } from "@/utils/formatters";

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
}) {
  const { state } = useAppContext();
  const tokens = useThemeTokens(state.settings.darkMode);
  const darkMode = state.settings.darkMode;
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
  const titleLabel = useMemo(() => `${title} (${date})`, [date, title]);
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
      <Text style={[tokens.typography.sectionHeading, { color: tokens.colors.onSurface }]}>{titleLabel}</Text>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.punchInRow}>
          <View style={styles.punchInPickerWrap}>
            <TimePicker label="Punch In Time" value={punchIn} onChange={setPunchIn} />
          </View>
          {allowMakeActive ? (
            <Pressable
              onPress={toggleActiveState}
              style={[
                styles.makeActiveButton,
                {
                  backgroundColor: makeActive
                    ? tokens.colors.primary
                    : darkMode
                      ? tokens.colors.surfaceContainer
                      : tokens.colors.surfaceLow,
                  borderColor: makeActive ? tokens.colors.primary : tokens.colors.outlineVariant,
                  borderRadius: tokens.radius.input,
                },
              ]}
            >
              <Text
                style={[
                  tokens.typography.badge,
                  { color: makeActive ? tokens.colors.onPrimary : tokens.colors.onSurface },
                ]}
              >
                Make Active
              </Text>
            </Pressable>
          ) : null}
        </View>
        <TimePicker label="Punch Out Time" value={punchOut} onChange={setPunchOut} disabled={makeActive} />
        <View style={styles.section}>
          <Text style={[tokens.typography.sectionHeading, { color: tokens.colors.onSurface }]}>Breaks</Text>
          {breaks.map((breakItem, index) => (
            <View
              key={`${breakItem.id ?? index}`}
              style={[
                styles.breakCard,
                {
                  backgroundColor: darkMode ? tokens.colors.surfaceContainer : tokens.colors.surfaceLow,
                  borderColor: tokens.colors.outlineVariant,
                  borderRadius: tokens.radius.card,
                },
              ]}
            >
              <TimePicker
                label={`Break ${index + 1} In`}
                value={breakItem.break_in}
                onChange={(next) =>
                  setBreaks((current) =>
                    current.map((item, itemIndex) => (itemIndex === index ? { ...item, break_in: next } : item)),
                  )
                }
              />
              <TimePicker
                label={`Break ${index + 1} Out`}
                value={breakItem.break_out}
                pickerBaseValue={breakItem.break_in}
                onChange={(next) =>
                  setBreaks((current) =>
                    current.map((item, itemIndex) => (itemIndex === index ? { ...item, break_out: next } : item)),
                  )
                }
              />
              <PunchButton
                size="compact"
                label="Delete Break"
                variant="danger"
                onPress={() => setBreaks((current) => current.filter((_, itemIndex) => itemIndex !== index))}
              />
            </View>
          ))}
          <PunchButton
            size="compact"
            label="Add Break"
            variant="secondary"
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
        <View style={styles.footer}>
          <PunchButton label="Cancel" variant="secondary" onPress={onCancel} />
          <PunchButton
            label={mode === "create" ? "Create" : "Save"}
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
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 14,
    paddingBottom: 12,
  },
  section: {
    gap: 10,
  },
  punchInRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-end",
  },
  punchInPickerWrap: {
    flex: 1,
  },
  makeActiveButton: {
    minHeight: 46,
    borderWidth: 1,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  breakCard: {
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  footer: {
    flexDirection: "row",
    gap: 8,
  },
});
