import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, Txt } from "@/src/components/ui";
import { useAuth } from "@/src/context/AuthContext";
import { apiFetch, errorMessage } from "@/src/api/client";
import { claimGuestPractice } from "@/src/utils/guestPractice";
import { Landscape } from "@/src/scenery/Landscape";
import { colors, fonts, radius, spacing } from "@/src/theme";

// Ready answers, because a blank box right after signing up is where people
// stop. Tapping one fills the box, and it can still be edited.
const ANSWERS = [
  "To stay strong as I grow old.",
  "To find a little calm each day.",
  "To learn the old practices properly.",
  "Because I would like to live a very long time.",
];

// Immortal is Chinese Dao practice and nothing else, so there is no path to
// choose: one question, then straight to the first practice.
export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const { setUser } = useAuth();
  const [intention, setIntention] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ user: any }>("/auth/onboarding", {
        method: "POST",
        body: { intention: intention.trim() || "To practise a little, every day.", path_choice: "dao" },
      });
      // Breaths taken on the welcome page before signing up count as today.
      await claimGuestPractice();
      setUser(res.user);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <Landscape scene="day" veil={0.35} />
      <KeyboardAwareScrollView
        contentContainerStyle={{ padding: spacing.xl, paddingBottom: insets.bottom + 120 }}
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
      >
        <Txt variant="caption" color={colors.brandPrimary}>ONE QUIET QUESTION</Txt>
        <Txt variant="displaySm" style={{ marginTop: spacing.sm }}>
          What draws you to longevity?
        </Txt>
        <Txt variant="bodySm" style={{ marginTop: spacing.sm, marginBottom: spacing.lg }}>
          There is no wrong answer. Only you see it, and Immortal shows it back to you as your days add up.
        </Txt>

        <TextInput
          value={intention}
          onChangeText={setIntention}
          placeholder="I want to move through my later years with clarity and calm…"
          placeholderTextColor={colors.muted}
          multiline
          maxLength={500}
          style={styles.intentionInput}
          testID="onboarding-intention-input"
        />

        <View style={styles.answers}>
          {ANSWERS.map((a) => (
            <Pressable
              key={a}
              accessibilityRole="button"
              onPress={() => setIntention(a)}
              style={[styles.answer, intention === a && styles.answerOn]}
              testID={`onboarding-answer-${ANSWERS.indexOf(a)}`}
            >
              <Txt variant="bodySm" color={colors.onSurface}>{a}</Txt>
            </Pressable>
          ))}
        </View>

        <Txt variant="bodySm" style={{ marginTop: spacing.xl }}>
          You can also leave this empty. Next you get one short Daoist practice for right now. Most take a few minutes and need no
          experience, no mat and no special clothes.
        </Txt>
      </KeyboardAwareScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {error ? (
          <Txt variant="bodySm" color={colors.error} style={{ marginBottom: spacing.sm }} testID="onboarding-error">
            {error}
          </Txt>
        ) : null}
        <Button
          label="Enter the path"
          onPress={submit}
          loading={busy}
          testID="onboarding-submit-button"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  intentionInput: {
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    minHeight: 110,
    textAlignVertical: "top",
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 24,
    color: colors.onSurface,
  },
  answers: { marginTop: spacing.md, gap: spacing.sm, alignItems: "flex-start" },
  answer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  answerOn: { borderColor: colors.brandPrimary, backgroundColor: colors.surfaceTertiary },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
});
