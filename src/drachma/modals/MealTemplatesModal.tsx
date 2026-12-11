import { useEffect, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { AppIcon } from "@/components/AppIcon";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { useThemeTokens } from "@/theme";
import { formatCurrency } from "../constants";
import { CurrencyCode, MealTemplate } from "../types";

export function MealTemplatesModal({
  visible,
  templates,
  currencyCode,
  onClose,
  onSaveTemplate,
  onDeleteTemplate,
}: {
  visible: boolean;
  templates: MealTemplate[];
  currencyCode: CurrencyCode;
  onClose: () => void;
  onSaveTemplate: (input: { id?: string; name: string; price: number; isActive?: boolean }) => Promise<boolean | void>;
  onDeleteTemplate: (templateId: string) => Promise<boolean | void>;
}) {
  const tokens = useThemeTokens();
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState("");
  const [priceText, setPriceText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const startEdit = (tpl: MealTemplate) => {
    setEditingId(tpl.id);
    setName(tpl.name);
    setPriceText(String(tpl.price));
    setError(null);
  };

  const resetForm = () => {
    setEditingId(undefined);
    setName("");
    setPriceText("");
    setError(null);
  };

  useEffect(() => {
    if (visible) {
      resetForm();
    }
  }, [visible]);

  const handleSave = async () => {
    const parsedPrice = Number(priceText);
    if (!name.trim()) {
      setError("Enter a meal name.");
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError("Enter a valid price.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const ok = await onSaveTemplate({ id: editingId, name: name.trim(), price: parsedPrice, isActive: true });
      if (ok !== false) {
        resetForm();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save meal template.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (tpl: MealTemplate) => {
    if (busyId) return;
    setError(null);
    setBusyId(tpl.id);
    try {
      await onSaveTemplate({
        id: tpl.id,
        name: tpl.name,
        price: tpl.price,
        isActive: tpl.is_active !== 1,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update meal template.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = (tpl: MealTemplate) => {
    if (busyId) return;
    const runDelete = async () => {
      setError(null);
      setBusyId(tpl.id);
      try {
        await onDeleteTemplate(tpl.id);
        if (editingId === tpl.id) {
          resetForm();
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not delete meal template.");
      } finally {
        setBusyId(null);
      }
    };

    if (Platform.OS === "web" && typeof window !== "undefined") {
      if (window.confirm(`Delete meal template "${tpl.name}"?`)) {
        void runDelete();
      }
      return;
    }

    Alert.alert("Delete meal template", `Remove "${tpl.name}" from your templates?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => void runDelete() },
    ]);
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <ScrollView
        contentContainerStyle={{ gap: tokens.spacing.md }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={{ gap: 2 }}>
          <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>Meal templates</Text>
          <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
            Manage your regular daily meals and default prices.
          </Text>
        </View>

        <View
          style={[
            styles.formCard,
            {
              backgroundColor: tokens.colors.bg,
              borderColor: tokens.colors.line,
              borderRadius: tokens.radius.card,
            },
          ]}
        >
          <Text style={[tokens.typography.label, { color: tokens.colors.inkMuted }]}>
            {editingId ? "EDIT TEMPLATE" : "NEW TEMPLATE"}
          </Text>
          <View style={[styles.inputRow, { gap: tokens.spacing.sm }]}>
            <TextInput
              accessibilityLabel="Meal template name"
              value={name}
              onChangeText={setName}
              placeholder="Name (e.g. Breakfast)"
              placeholderTextColor={tokens.colors.inkMuted}
              style={[
                styles.nameInput,
                tokens.typography.body,
                {
                  color: tokens.colors.ink,
                  backgroundColor: tokens.colors.surface,
                  borderColor: tokens.colors.line,
                  borderRadius: tokens.radius.control,
                },
              ]}
            />
            <TextInput
              accessibilityLabel="Meal template price"
              value={priceText}
              onChangeText={setPriceText}
              keyboardType="decimal-pad"
              placeholder="Price"
              placeholderTextColor={tokens.colors.inkMuted}
              style={[
                styles.priceInput,
                tokens.typography.body,
                tokens.tabularNums,
                {
                  color: tokens.colors.ink,
                  backgroundColor: tokens.colors.surface,
                  borderColor: tokens.colors.line,
                  borderRadius: tokens.radius.control,
                },
              ]}
            />
          </View>
          {error ? (
            <Text style={[tokens.typography.secondary, { color: tokens.colors.danger }]}>{error}</Text>
          ) : null}
          <View style={[styles.formActions, { gap: tokens.spacing.sm }]}>
            {editingId ? (
              <Button label="Cancel edit" variant="secondary" size="compact" flex onPress={resetForm} />
            ) : null}
            <Button
              label={editingId ? "Update template" : "Add template"}
              variant="primary"
              size="compact"
              icon="plus"
              flex
              disabled={saving}
              onPress={() => void handleSave()}
            />
          </View>
        </View>

        <View style={{ gap: tokens.spacing.xs }}>
          {templates.map((tpl) => {
            const active = tpl.is_active === 1;
            return (
              <View
                key={tpl.id}
                style={[
                  styles.itemRow,
                  {
                    borderColor: tokens.colors.line,
                    backgroundColor: tokens.colors.surface,
                    borderRadius: tokens.radius.control,
                  },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${tpl.name}`}
                  onPress={() => startEdit(tpl)}
                  style={styles.itemMain}
                >
                  <Text
                    style={[
                      tokens.typography.bodyMedium,
                      { color: active ? tokens.colors.ink : tokens.colors.inkMuted },
                    ]}
                  >
                    {tpl.name}
                  </Text>
                  <Text style={[tokens.typography.secondary, tokens.tabularNums, { color: tokens.colors.inkMuted }]}>
                    {formatCurrency(tpl.price, currencyCode)} · {active ? "Active" : "Hidden"}
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={active ? `Hide ${tpl.name}` : `Show ${tpl.name}`}
                  disabled={busyId === tpl.id}
                  onPress={() => void handleToggleActive(tpl)}
                  style={[styles.iconBtn, { opacity: busyId === tpl.id ? 0.45 : 1 }]}
                >
                  <AppIcon
                    name={active ? "eye-outline" : "eye-off-outline"}
                    size="inline"
                    color={active ? tokens.colors.brand : tokens.colors.inkMuted}
                  />
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${tpl.name}`}
                  disabled={busyId === tpl.id}
                  onPress={() => handleDelete(tpl)}
                  style={[styles.iconBtn, { opacity: busyId === tpl.id ? 0.45 : 1 }]}
                >
                  <AppIcon name="trash-can-outline" size="inline" color={tokens.colors.danger} />
                </Pressable>
              </View>
            );
          })}
        </View>

        <Button label="Done" variant="secondary" fullWidth onPress={onClose} />
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  formCard: {
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  inputRow: {
    flexDirection: "row",
  },
  nameInput: {
    flex: 2,
    minWidth: 0,
    minHeight: 44,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  priceInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  formActions: {
    flexDirection: "row",
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 4,
    minHeight: 52,
  },
  itemMain: {
    flex: 1,
    paddingVertical: 8,
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
});
