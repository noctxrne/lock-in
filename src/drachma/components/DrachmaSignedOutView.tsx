import { View } from "react-native";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { useThemeTokens } from "@/theme";

export function DrachmaSignedOutView({ onOpenAuth }: { onOpenAuth: () => void }) {
  const tokens = useThemeTokens();

  return (
    <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: tokens.spacing.lg, gap: tokens.spacing.md }}>
      <EmptyState
        icon="account-lock-outline"
        heading="Signed out of Drachma"
        body="Sign in or create a private account to view and sync your meals, expenses, budgets, and EMI plans."
      />
      <Button
        label="Sign in or create account"
        variant="primary"
        icon="account-circle-outline"
        fullWidth
        onPress={onOpenAuth}
      />
    </View>
  );
}
