import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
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
  onSaveTemplate: (input: { id?: string; name: string; price: number; isActive?: boolean }) => Promise<void>;
  onDeleteTemplate: (templateId: string) => Promise<void>;
}) {
  const tokens = useThemeTokens();
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState("");
  const [priceText, setPriceText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
      await onSaveTemplate({ id: editingId, name: name.trim(), price: parsedPrice, isActive: true });
      resetForm();
    } finally {
      setSaving(false);
    }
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
                  onPress={() =>
                    void onSaveTemplate({
                      id: tpl.id,
                      name: tpl.name,
                      price: tpl.price,
                      isActive: !active,
                    })
                  }
                  style={styles.iconBtn}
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
                  onPress={() => void onDeleteTemplate(tpl.id)}
                  style={styles.iconBtn}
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
    minHeight: 44,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  priceInput: {
    flex: 1,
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
