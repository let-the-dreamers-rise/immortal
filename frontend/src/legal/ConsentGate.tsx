// Shown over the app to a signed-in member who has not agreed to the current
// Terms and Privacy Policy: someone who joined on an older version, or everyone
// after a change that matters. Once every three months it is a short reminder
// of the rules instead.
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useRouter, useSegments } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { apiFetch, errorMessage } from "@/src/api/client";
import { Button, Txt } from "@/src/components/ui";
import { useAuth } from "@/src/context/AuthContext";
import { allAgreed, consentBody, ConsentBoxes, NO_CONSENT } from "@/src/legal/ConsentBoxes";
import { LEGAL_VERSION, REMIND_AFTER_DAYS } from "@/src/legal/version";
import { colors, radius, spacing } from "@/src/theme";
import { storage } from "@/src/utils/storage";

const DAY = 86400000;

export function ConsentGate() {
  const { user, setUser, logout } = useAuth();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const seg0 = (useSegments() as string[])[0];
  const [consent, setConsent] = useState(NO_CONSENT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remind, setRemind] = useState(false);

  const userId = user?.user_id;
  const agreed = user?.legal_version === LEGAL_VERSION;
  const acceptedAt = user?.legal_accepted_at;
  const key = `immortal_rules_reminder_${userId}`;

  useEffect(() => {
    setRemind(false);
    if (!userId || !agreed) return;
    let live = true;
    storage.getItem<string>(key, "").then((seen) => {
      const last = Math.max(Number(seen) || 0, acceptedAt ? new Date(acceptedAt).getTime() : 0);
      if (live) setRemind(Date.now() - last > REMIND_AFTER_DAYS * DAY);
    });
    return () => {
      live = false;
    };
  }, [userId, agreed, acceptedAt, key]);

  // Never over the documents themselves, a session in progress, or Settings,
  // where someone who does not agree can export or delete their account.
  if (!user || seg0 === "legal" || seg0 === "session" || seg0 === "settings") return null;
  if (agreed && !remind) return null;
  // A server from before this existed cannot record an answer, so don't ask.
  if (user.legal_version === undefined) return null;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ user: any }>("/account/consent", { method: "POST", body: consentBody(consent) });
      setUser(res.user);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const dismiss = () => {
    setRemind(false);
    storage.setItem(key, String(Date.now())).catch(() => {});
  };

  return (
    <View style={styles.cover} accessibilityViewIsModal testID="consent-gate">
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: spacing.xl, paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl }}
      >
        {agreed ? (
          <View style={styles.card}>
            <Txt variant="title">A reminder of the rules</Txt>
            <Txt variant="bodySm" style={{ marginTop: spacing.sm, marginBottom: spacing.lg }}>
              Be kind, share only your own experience, and never tell someone a practice will treat an illness. Posts that
              break the Terms are removed, and accounts that keep breaking them are closed.
            </Txt>
            <Button label="Understood" onPress={dismiss} testID="rules-understood" />
            <Button label="Read the Terms" variant="ghost" onPress={() => router.push("/legal/terms")} style={{ marginTop: spacing.sm }} />
          </View>
        ) : (
          <View style={styles.card}>
            <Txt variant="title">Before you go on</Txt>
            <Txt variant="bodySm" style={{ marginTop: spacing.sm, marginBottom: spacing.lg }}>
              The Terms and Privacy Policy have been updated. Please look at these three points.
            </Txt>
            <ConsentBoxes value={consent} onChange={setConsent} />
            {error ? <Txt variant="bodySm" color={colors.error} style={{ marginTop: spacing.md }}>{error}</Txt> : null}
            <Button label="Continue" onPress={save} loading={busy} disabled={!allAgreed(consent)} style={{ marginTop: spacing.lg }} testID="consent-continue" />
            {user.onboarded ? (
              <Button label="Download or delete my data" variant="ghost" onPress={() => router.push("/settings")} style={{ marginTop: spacing.sm }} testID="consent-settings" />
            ) : (
              <Button label="Sign out" variant="ghost" onPress={logout} style={{ marginTop: spacing.sm }} />
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(247,245,240,0.97)", zIndex: 20 },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: spacing.xl },
});
