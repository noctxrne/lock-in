import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { ListRow } from "@/components/ListRow";
import { SegmentedControl } from "@/components/SegmentedControl";
import { useThemeTokens } from "@/theme";
import { CurrencyCode, DrachmaAccount } from "../types";

export function AccountAuthModal({
  visible,
  accounts,
  activeAccount,
  defaultCurrency,
  onClose,
  onCreateAccount,
  onSignIn,
  onSwitchAccount,
  onUpdateSyncConfig,
}: {
  visible: boolean;
  accounts: DrachmaAccount[];
  activeAccount: DrachmaAccount | null;
  defaultCurrency: CurrencyCode;
  onClose: () => void;
  onCreateAccount: (params: { name: string; email: string; password: string; currencyCode?: CurrencyCode }) => Promise<boolean | void>;
  onSignIn: (params: { email: string; password: string }) => Promise<boolean | void>;
  onSwitchAccount: (accountId: string) => Promise<boolean | void>;
  onUpdateSyncConfig: (endpoint: string | null, token?: string | null, email?: string | null) => Promise<boolean | void>;
}) {
  const tokens = useThemeTokens();
  const [tab, setTab] = useState<"Switch" | "Create" | "Sign in" | "Sync URL">(
    accounts.length > 0 ? "Switch" : "Sync URL",
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [syncUrl, setSyncUrl] = useState("");
  const [syncToken, setSyncToken] = useState("");
  const [syncEmail, setSyncEmail] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTab(accounts.length > 0 && activeAccount ? "Switch" : "Sync URL");
    setName("");
    setEmail("");
    setPassword("");
    setSyncUrl(activeAccount?.sync_endpoint ?? "");
    setSyncToken(activeAccount?.sync_token ?? "");
    setSyncEmail(activeAccount?.email ?? "");
    setShowToken(false);
    setError(null);
  }, [accounts.length, activeAccount, visible]);

  const handleCreate = async () => {
    if (!name.trim() || !email.trim() || password.length < 4) {
      setError("Enter name, valid email, and a password (4+ characters).");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const ok = await onCreateAccount({
        name: name.trim(),
        email: email.trim(),
        password,
        currencyCode: defaultCurrency,
      });
      if (ok !== false) {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignIn = async () => {
    if (!email.trim()) {
      setError("Enter your account email.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const ok = await onSignIn({ email: email.trim(), password });
      if (ok !== false) {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveSyncUrl = async () => {
    if (!activeAccount && !syncUrl.trim()) {
      setError("Enter your sync endpoint URL to connect.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const ok = await onUpdateSyncConfig(
        syncUrl.trim() || null,
        syncToken.trim() || null,
        syncEmail.trim() || null,
      );
      if (ok !== false) {
        onClose();
      } else {
        setError("Could not connect or sync. Verify your Sync URL and Bearer token.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save sync settings.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitch = async (accountId: string) => {
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const ok = await onSwitchAccount(accountId);
      if (ok !== false) {
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not switch account.");
    } finally {
      setSubmitting(false);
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
          <Text style={[tokens.typography.heading, { color: tokens.colors.ink }]}>
            Personal account & sync
          </Text>
          <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
            Each account keeps its own private meals, expenses, budgets, and EMI plans.
          </Text>
        </View>

        <SegmentedControl
          compact
          options={["Switch", "Create", "Sign in", "Sync URL"]}
          value={tab}
          onChange={(next) => {
            setTab(next);
            setError(null);
          }}
        />

        {tab === "Switch" ? (
          <View
            style={[
              styles.card,
              { borderColor: tokens.colors.line, borderRadius: tokens.radius.card },
            ]}
          >
            {accounts.map((acct, index) => (
              <ListRow
                key={acct.id}
                title={acct.name}
                subtitle={acct.email}
                leadingIcon={acct.id === activeAccount?.id ? "check-circle-outline" : "account-circle-outline"}
                trailingSubtext={acct.id === activeAccount?.id ? "Active" : "Switch"}
                showDivider={index < accounts.length - 1}
                dividerInset={tokens.spacing.lg}
                onPress={() => {
                  void handleSwitch(acct.id);
                }}
              />
            ))}
          </View>
        ) : null}

        {tab === "Create" ? (
          <View style={{ gap: tokens.spacing.sm }}>
            <TextInput
              accessibilityLabel="Display name"
              value={name}
              onChangeText={setName}
              placeholder="Display name"
              placeholderTextColor={tokens.colors.inkMuted}
              style={[
                styles.input,
                tokens.typography.body,
                { color: tokens.colors.ink, backgroundColor: tokens.colors.surfaceAlt, borderRadius: tokens.radius.control },
              ]}
            />
            <TextInput
              accessibilityLabel="Email address"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="Email address"
              placeholderTextColor={tokens.colors.inkMuted}
              style={[
                styles.input,
                tokens.typography.body,
                { color: tokens.colors.ink, backgroundColor: tokens.colors.surfaceAlt, borderRadius: tokens.radius.control },
              ]}
            />
            <TextInput
              accessibilityLabel="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Password (min 4 characters)"
              placeholderTextColor={tokens.colors.inkMuted}
              style={[
                styles.input,
                tokens.typography.body,
                { color: tokens.colors.ink, backgroundColor: tokens.colors.surfaceAlt, borderRadius: tokens.radius.control },
              ]}
            />
            <Button
              label="Create private account"
              variant="primary"
              icon="account-plus-outline"
              disabled={submitting}
              onPress={() => void handleCreate()}
            />
          </View>
        ) : null}

        {tab === "Sign in" ? (
          <View style={{ gap: tokens.spacing.sm }}>
            <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
              Sign in to an account stored on this device. To connect your online Drachma account, use the Sync URL tab with your sync endpoint and Bearer token.
            </Text>
            <TextInput
              accessibilityLabel="Account email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="Account email"
              placeholderTextColor={tokens.colors.inkMuted}
              style={[
                styles.input,
                tokens.typography.body,
                { color: tokens.colors.ink, backgroundColor: tokens.colors.surfaceAlt, borderRadius: tokens.radius.control },
              ]}
            />
            <TextInput
              accessibilityLabel="Account password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Password"
              placeholderTextColor={tokens.colors.inkMuted}
              style={[
                styles.input,
                tokens.typography.body,
                { color: tokens.colors.ink, backgroundColor: tokens.colors.surfaceAlt, borderRadius: tokens.radius.control },
              ]}
            />
            <Button
              label="Sign in"
              variant="primary"
              icon="login"
              disabled={submitting}
              onPress={() => void handleSignIn()}
            />
          </View>
        ) : null}

        {tab === "Sync URL" ? (
          <View style={{ gap: tokens.spacing.sm }}>
            <Text style={[tokens.typography.secondary, { color: tokens.colors.inkMuted }]}>
              Enter your Drachma sync endpoint URL, account email, and Bearer token to connect and sync immediately. Leave URL blank (when signed in) for offline-first local mode.
            </Text>
            {!activeAccount ? (
              <TextInput
                accessibilityLabel="Sync account email"
                value={syncEmail}
                onChangeText={setSyncEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="Your Drachma account email"
                placeholderTextColor={tokens.colors.inkMuted}
                style={[
                  styles.input,
                  tokens.typography.body,
                  { color: tokens.colors.ink, backgroundColor: tokens.colors.surfaceAlt, borderRadius: tokens.radius.control },
                ]}
              />
            ) : null}
            <TextInput
              accessibilityLabel="Sync endpoint URL"
              value={syncUrl}
              onChangeText={setSyncUrl}
              autoCapitalize="none"
              keyboardType="url"
              placeholder="https://<your-app>/api/drachma/sync"
              placeholderTextColor={tokens.colors.inkMuted}
              style={[
                styles.input,
                tokens.typography.body,
                { color: tokens.colors.ink, backgroundColor: tokens.colors.surfaceAlt, borderRadius: tokens.radius.control },
              ]}
            />
            <TextInput
              accessibilityLabel="Sync bearer token"
              value={syncToken}
              onChangeText={setSyncToken}
              autoCapitalize="none"
              secureTextEntry={!showToken}
              placeholder="Bearer token / API key"
              placeholderTextColor={tokens.colors.inkMuted}
              style={[
                styles.input,
                tokens.typography.body,
                { color: tokens.colors.ink, backgroundColor: tokens.colors.surfaceAlt, borderRadius: tokens.radius.control },
              ]}
            />
            <Button
              label={showToken ? "Hide token" : "Show token"}
              variant="ghost"
              size="compact"
              onPress={() => setShowToken((prev) => !prev)}
            />
            <Button
              label={activeAccount ? "Save & sync now" : "Connect & sync"}
              variant="primary"
              icon="cloud-sync-outline"
              disabled={submitting}
              onPress={() => void handleSaveSyncUrl()}
            />
          </View>
        ) : null}

        {error ? (
          <Text style={[tokens.typography.secondary, { color: tokens.colors.danger }]}>{error}</Text>
        ) : null}

        <Button label="Close" variant="secondary" fullWidth onPress={onClose} />
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    overflow: "hidden",
  },
  input: {
    minHeight: 44,
    paddingHorizontal: 12,
  },
});
