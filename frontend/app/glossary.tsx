// The words a practitioner meets: qi, dantian, jing and the rest, each with
// its characters, pinyin and a plain explanation. Opened from a practice
// page, the word that was tapped is shown first.
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CaretLeft } from "@/src/components/icons";
import { ErrorState, Loading, Txt } from "@/src/components/ui";
import { apiFetch, errorMessage } from "@/src/api/client";
import { goBack } from "@/src/utils/navigation";
import { colors, radius, spacing } from "@/src/theme";

type Term = { term_id: string; hanzi: string; pinyin: string; term: string; body: string };

export default function Glossary() {
  const { term } = useLocalSearchParams<{ term?: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [terms, setTerms] = useState<Term[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setError(null);
    apiFetch<{ glossary: Term[] }>("/glossary")
      .then((r) => setTerms(r.glossary))
      .catch((e) => setError(errorMessage(e)));
  };
  useEffect(load, []);

  // The tapped word comes first, so it is on screen without any scrolling.
  const ordered = terms
    ? [...terms.filter((t) => t.term_id === term), ...terms.filter((t) => t.term_id !== term)]
    : null;

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.topbar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => goBack(router)} hitSlop={12} testID="glossary-back">
          <CaretLeft size={22} color={colors.onSurface} weight="bold" />
        </Pressable>
      </View>
      {!ordered ? (
        error ? <ErrorState message={error} onRetry={load} /> : <Loading />
      ) : (
        <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: insets.bottom + spacing.xxxl }}>
          <Txt variant="displaySm">Words of the practice</Txt>
          <Txt variant="bodySm" color={colors.muted} style={{ marginTop: spacing.xs, marginBottom: spacing.lg }}>
            Traditional ideas, explained plainly. They are a way of describing experience, not anatomy.
          </Txt>
          {ordered.map((t) => (
            <View
              key={t.term_id}
              style={[styles.card, t.term_id === term && styles.cardActive]}
              testID={`glossary-${t.term_id}`}
            >
              <View style={styles.head}>
                <Txt style={styles.hanzi}>{t.hanzi}</Txt>
                <View style={{ flex: 1 }}>
                  <Txt variant="title">{t.term}</Txt>
                  <Txt variant="caption" color={colors.muted}>{t.pinyin}</Txt>
                </View>
              </View>
              <Txt variant="body" style={{ marginTop: spacing.sm }}>{t.body}</Txt>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  topbar: { paddingHorizontal: spacing.xl, paddingBottom: spacing.sm },
  card: {
    padding: spacing.lg,
    marginBottom: spacing.md,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    borderLeftWidth: 3,
    borderLeftColor: "transparent",
  },
  cardActive: { borderLeftColor: colors.seal },
  head: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  hanzi: { fontSize: 30, lineHeight: 38, color: colors.ink, minWidth: 64 },
});
