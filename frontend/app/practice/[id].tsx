import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CaretLeft, Warning, Clock, Barbell } from "@/src/components/icons";

import { Button, ErrorState, Loading, Txt } from "@/src/components/ui";
import { apiFetch, errorMessage, mediaUri } from "@/src/api/client";
import { goBack } from "@/src/utils/navigation";
import { StepDetailCard, type StepDetail } from "@/src/practice/StepDetail";
import { useScreenFocused } from "@/src/utils/layout";
import { MoveFigure } from "@/src/practice/figure/MoveFigure";
import { coverMove, stillsFor } from "@/src/practice/figure/moves";
import { LearnSection, type Learn } from "@/src/practice/LearnSection";
import { Landscape } from "@/src/scenery/Landscape";
import { Seal } from "@/src/scenery/Seal";
import type { Scene } from "@/src/scenery/scenes";
import { colors, fonts, radius, spacing } from "@/src/theme";

type Practice = {
  practice_id: string;
  title: string;
  tradition: string;
  category: string;
  difficulty: string;
  time_min: number;
  seconds?: number;
  origin_text: string;
  historical_context: string;
  modern_understanding: string;
  evidence_note?: string | null;
  instructions: string[];
  step_details?: StepDetail[];
  safety_note?: string | null;
  illustration_url: string;
  has_illustration: boolean;
  learn?: Learn;
};

// Stillness belongs to night and dusk, movement to dawn, the rest to day.
function sceneFor(category: string): Scene {
  if (["Meditation", "Internal"].includes(category)) return "night";
  if (["Standing", "Breathwork"].includes(category)) return "dusk";
  if (["Movement", "Qi Gong"].includes(category)) return "dawn";
  return "day";
}

export default function PracticeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const focused = useScreenFocused();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [p, setP] = useState<Practice | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setError(null);
    apiFetch<{ practice: Practice }>(`/practices/${id}`)
      .then((r) => setP(r.practice))
      .catch((e) => setError(errorMessage(e)));
  };

  useEffect(load, [id]);

  if (!p) {
    // The figure is drawn in the app, so it can be moving before the server answers.
    const waitingMove = coverMove(id);
    return (
      <View style={[styles.container, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" style={{ padding: spacing.lg }} onPress={() => goBack(router)} hitSlop={10}>
          <CaretLeft size={22} color={colors.onSurface} weight="bold" />
        </Pressable>
        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : (
          <>
            {waitingMove ? (
              <View style={{ alignItems: "center" }}>
                <MoveFigure move={waitingMove} playing={focused} size={210} showCue={false} label="A practitioner moving while the page opens" />
              </View>
            ) : null}
            <Loading slowLabel="Opening the practice. The first one can take a few seconds." />
          </>
        )}
      </View>
    );
  }

  // Some practices are ways of living (diet, sleep, seasons), not something
  // you time. Those get "I did this today" instead of a meaningless timer.
  const timed = !!p.seconds || p.time_min > 0;
  const minutes = p.seconds ? `${p.seconds} sec` : p.time_min > 5 ? "5 min or longer" : `${p.time_min} min`;
  const logToday = () => router.push(`/log/new?practice=${p.practice_id}`);

  // The library's own pose, moving, so the page shows the practice before it explains it.
  const firstMove = p.has_illustration ? null : coverMove(p.practice_id);

  const grad: [string, string] = ["#8C9A86", "#5E6C58"];

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xxxl }} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <LinearGradient colors={grad} style={StyleSheet.absoluteFill} />
          {p.has_illustration ? (
            <Image source={{ uri: mediaUri(p.illustration_url) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={400} />
          ) : (
            <Landscape scene={sceneFor(p.category)} veil={0.15} fadeTo={colors.surface} position="center" />
          )}
          {p.has_illustration ? <LinearGradient colors={["rgba(247,245,240,0)", colors.surface]} style={StyleSheet.absoluteFill} /> : null}
          <Pressable accessibilityRole="button" accessibilityLabel="Back" style={[styles.back, { top: insets.top + spacing.sm }]} onPress={() => goBack(router)} testID="practice-back-button" hitSlop={10}>
            <CaretLeft size={22} color={colors.onSurface} weight="bold" />
          </Pressable>
          {firstMove ? (
            <View style={[styles.heroFigure, { top: insets.top + spacing.sm }]}>
              <MoveFigure move={firstMove} playing={focused} size={210} showCue={false} label={`A practitioner showing ${p.title}`} />
            </View>
          ) : null}
          <View style={styles.heroContent}>
            {p.learn ? (
              <View style={styles.nameRow}>
                <View style={{ flex: 1 }}>
                  <Txt style={styles.hanzi} testID="practice-hanzi">{p.learn.hanzi}</Txt>
                  <Txt variant="caption" color={colors.onSurfaceSecondary}>
                    {p.learn.pinyin.toUpperCase()}
                  </Txt>
                </View>
                {firstMove ? null : <Seal text="道家" size={36} />}
              </View>
            ) : (
              <Txt variant="caption" color={colors.onSurfaceSecondary}>DAO TRADITION</Txt>
            )}
            <Txt variant="display" style={{ fontSize: 30, lineHeight: 34, marginTop: spacing.sm }}>{p.title}</Txt>
            {p.learn ? (
              <Txt variant="bodySm" color={colors.onSurfaceSecondary} style={{ marginTop: 4 }}>
                {p.learn.meaning}
              </Txt>
            ) : null}
          </View>
        </View>

        <View style={styles.body}>
          <View style={styles.metaRow}>
            <Meta icon={<Barbell size={16} color={colors.brandSecondary} weight="regular" />} label={p.difficulty} />
            {p.time_min > 0 ? <Meta icon={<Clock size={16} color={colors.brandSecondary} weight="regular" />} label={`${p.time_min} min`} /> : null}
            <Meta label={p.category} />
          </View>

          {timed ? (
            <Button
              label={`Begin · ${minutes}`}
              onPress={() => router.push(`/session/${p.practice_id}`)}
              style={{ marginTop: spacing.lg }}
              testID="practice-begin-button"
            />
          ) : (
            <Button label="I lived this today" onPress={logToday} style={{ marginTop: spacing.lg }} testID="practice-begin-button" />
          )}

          {p.safety_note ? (
            <View style={styles.safety}>
              <Warning size={16} color={colors.warning} weight="fill" />
              <Txt variant="bodySm" color={colors.warning} style={{ flex: 1, marginLeft: spacing.sm }}>{p.safety_note}</Txt>
            </View>
          ) : null}

          {["Breathwork", "Pranayama", "Internal"].includes(p.category) ? (
            <View style={styles.readiness}>
              <Txt variant="label" style={{ marginBottom: spacing.xs }}>Before you begin</Txt>
              <Txt variant="bodySm" color={colors.onSurfaceSecondary}>
                Breath and internal practices ask a little of the body. Please skip today, ease off, or check with your
                doctor first if you are pregnant, have a heart, blood-pressure or respiratory condition, a seizure or
                fainting history, or simply feel unwell. Never force the breath — stop if you feel dizzy.
              </Txt>
            </View>
          ) : null}

          <Section label="Historical context">
            <Txt variant="caption" color={colors.brandSecondary} style={{ marginBottom: 4 }}>{p.origin_text}</Txt>
            <Txt variant="body">{p.historical_context}</Txt>
          </Section>

          {p.learn ? <LearnSection learn={p.learn} /> : null}

          <Section label="Modern understanding">
            <Txt variant="body">{p.modern_understanding}</Txt>
          </Section>

          {p.evidence_note ? (
            <Section label="What the evidence says">
              <Txt variant="body">{p.evidence_note}</Txt>
            </Section>
          ) : null}

          <Section label="How to practise">
            {p.instructions.map((step, i) => (
              <View key={i} style={{ marginBottom: spacing.md }}>
                <View style={[styles.step, { marginBottom: 0 }]}>
                  <Txt style={{ fontFamily: fonts.display, fontSize: 22, color: colors.brandPrimary, width: 28 }}>{i + 1}</Txt>
                  <Txt variant="body" style={{ flex: 1 }}>{step}</Txt>
                </View>
                {p.step_details?.[i] ? (
                  <View style={{ marginTop: spacing.sm, marginLeft: 28 + spacing.sm }}>
                    <StepDetailCard detail={p.step_details[i]} compact stills={stillsFor(p.practice_id, i)} />
                  </View>
                ) : null}
              </View>
            ))}
          </Section>

          {timed ? (
            <>
              <Button
                label={`Begin · ${minutes}`}
                onPress={() => router.push(`/session/${p.practice_id}`)}
                style={{ marginTop: spacing.xl }}
                testID="practice-begin-bottom"
              />
              <Button
                label="I did this without the timer"
                variant="ghost"
                onPress={logToday}
                style={{ marginTop: spacing.md }}
                testID="practice-log-button"
              />
            </>
          ) : (
            <Button label="I lived this today" onPress={logToday} style={{ marginTop: spacing.xl }} testID="practice-log-button" />
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function Meta({ icon, label }: { icon?: React.ReactNode; label: string }) {
  return (
    <View style={styles.meta}>
      {icon}
      <Txt variant="caption" style={{ marginLeft: icon ? 4 : 0 }}>{label.toUpperCase()}</Txt>
    </View>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: spacing.xl }}>
      <Txt variant="caption" color={colors.brandPrimary} style={{ marginBottom: spacing.sm }}>{label.toUpperCase()}</Txt>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  hero: { height: 430 },
  heroFigure: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  nameRow: { flexDirection: "row", alignItems: "flex-end", gap: spacing.md },
  hanzi: { fontSize: 44, lineHeight: 54, color: colors.onSurface, letterSpacing: 4 },
  heroContent: { flex: 1, justifyContent: "flex-end", padding: spacing.xl },
  back: {
    position: "absolute",
    left: spacing.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(247,245,240,0.8)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  body: { padding: spacing.xl },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  meta: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surfaceSecondary, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radius.pill },
  safety: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.lg,
    padding: spacing.md,
    backgroundColor: "#F0E6D0",
    borderRadius: radius.md,
  },
  step: { flexDirection: "row", alignItems: "flex-start", marginBottom: spacing.md, gap: spacing.sm },
  readiness: { marginTop: spacing.lg, padding: spacing.lg, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md, borderLeftWidth: 3, borderLeftColor: colors.info },
});
