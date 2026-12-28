// What someone sees when they open a link to Immortal for the first time.
//
// A stranger who taps the link in an email should know within a few seconds
// what this is, see it move, and be able to try it with no account. On a
// phone it is one column. On a laptop it is a full page, because most people
// who open the link from an email do so there, and a phone-width strip with
// empty sides told them nothing.
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, Txt } from "@/src/components/ui";
import { MoveFigure } from "@/src/practice/figure/MoveFigure";
import { moveFor, moveLength } from "@/src/practice/figure/moves";
import { PracticeCover } from "@/src/practice/PracticeCover";
import { Landscape } from "@/src/scenery/Landscape";
import { sceneForHour } from "@/src/scenery/scenes";
import { Seal } from "@/src/scenery/Seal";
import { colors, fonts, radius, spacing } from "@/src/theme";
import { useIsWide, useScreenFocused } from "@/src/utils/layout";

// Seated, one minute, nothing to learn first.
export const TRY_PRACTICE = "micro-dantian-breaths";

const HEADLINE = "Two thousand years of seeking long life.\nFive minutes of your day.";
const LEDE =
  "Immortal teaches the Daoist practices of nourishing life. Follow the figure, listen to each step, and let the days add up. It promises nothing. It comes from people who never stopped hoping.";

// The Eight Brocades, in order. The figure on this page works through them.
const BROCADES = [
  "Two hands hold up the heavens",
  "Draw the bow",
  "Separate heaven and earth",
  "The wise owl gazes backward",
  "Sway the head and swing the tail",
  "Two hands reach the feet",
  "Clench the fists and glare",
  "Bounce on the heels",
];

const REASONS = [
  {
    glyph: "今",
    title: "Something for right now",
    body: "Today picks one practice for the hour you are in: a minute of breathing at your desk, a walk, or a full set at dawn. Each step is shown and read aloud.",
  },
  {
    glyph: "始",
    title: "A way in for beginners",
    body: "Twelve weeks, five minutes a day, one small new thing at a time. It waits for you if you miss a day.",
  },
  {
    glyph: "松",
    title: "No streak to break",
    body: "Your days add up like a growing pine. A missed day costs nothing, so coming back is always easy.",
  },
  {
    glyph: "傳",
    title: "Practices carried for years",
    body: "Daoists kept these methods for ten, twenty, thirty years. In Lineages, members take up a long practice, log their days and leave notes for whoever comes next.",
  },
];

// Open to anyone: each page has the story, the method and the timer.
const LOOK_INSIDE = [
  { id: "ba-duan-jin", title: "Eight Brocades", line: "Eight movements, from 5 minutes" },
  { id: "zhan-zhuang", title: "Standing Like a Tree", line: "Stillness on two feet" },
  { id: "wu-qin-xi", title: "Five Animal Frolics", line: "Tiger, deer, bear, monkey, crane" },
  { id: "micro-eye-rest", title: "Palming the Eyes", line: "60 seconds after a screen" },
  { id: "otg-xing-gong", title: "Walking Practice", line: "On the way to anywhere" },
  { id: "dantian-breathing", title: "The Lower Dantian", line: "Where inner alchemy begins" },
];

function MovingBrocades({ size }: { size: number }) {
  const [i, setI] = useState(0);
  // The page stays mounted under whatever opens over it; the figure rests then.
  const focused = useScreenFocused();
  const move = moveFor("ba-duan-jin", i)!;
  useEffect(() => {
    if (!focused) return;
    const id = setTimeout(() => setI((n) => (n + 1) % BROCADES.length), moveLength(move) * 1000);
    return () => clearTimeout(id);
  }, [move, focused]);
  return (
    <View style={{ alignItems: "center" }} testID="welcome-figure">
      <MoveFigure move={move} playing={focused} restartKey={i} size={size} showCue={false} label={`A practitioner showing the Eight Brocades: ${BROCADES[i]}`} />
      <Txt variant="label" center style={{ marginTop: -spacing.sm }}>{BROCADES[i]}</Txt>
      <Txt variant="caption" center style={{ marginTop: 2 }}>{`${i + 1} of the Eight Brocades`}</Txt>
    </View>
  );
}

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const wide = useIsWide();
  const scene = sceneForHour(new Date().getHours());

  const tryIt = () => router.push(`/session/${TRY_PRACTICE}`);
  const join = () => router.push("/auth?mode=register");
  const signIn = () => router.push("/auth?mode=login");

  const brand = (
    <View style={styles.brand}>
      <Seal text="長生" size={wide ? 34 : 28} />
      <Txt variant="title" style={{ fontSize: wide ? 28 : 24, lineHeight: 32 }}>Immortal</Txt>
    </View>
  );

  const reasons = REASONS.map((r) => (
    <View key={r.title} style={[styles.reason, wide && styles.reasonWide]}>
      <Txt style={styles.reasonGlyph}>{r.glyph}</Txt>
      <View style={wide ? undefined : { flex: 1 }}>
        <Txt variant="label" style={wide ? { fontSize: 16, lineHeight: 22 } : undefined}>{r.title}</Txt>
        <Txt variant="bodySm" style={[{ marginTop: 2 }, wide && styles.wideText]}>{r.body}</Txt>
      </View>
    </View>
  ));

  const lookInside = (
    <View style={{ marginTop: wide ? 88 : spacing.xxl, alignSelf: "stretch" }}>
      <Txt variant="displaySm">Look inside</Txt>
      <Txt variant="bodySm" style={[{ marginTop: spacing.xs, marginBottom: spacing.lg }, wide && styles.wideText]}>
        Six of the twenty-eight practices, open to read and try with no account.
      </Txt>
      <View style={styles.grid}>
        {LOOK_INSIDE.map((p) => (
          <Pressable
            key={p.id}
            accessibilityRole="link"
            onPress={() => router.push(`/practice/${p.id}`)}
            style={wide ? styles.cellWide : styles.cell}
            testID={`welcome-practice-${p.id}`}
          >
            <PracticeCover practiceId={p.id} size={wide ? 200 : 120} style={{ height: wide ? 250 : 140, borderRadius: radius.lg }} />
            <Txt variant="label" style={[{ marginTop: spacing.sm }, wide && { fontSize: 16, lineHeight: 22 }]}>{p.title}</Txt>
            <Txt variant="bodySm" color={colors.muted}>{p.line}</Txt>
          </Pressable>
        ))}
      </View>
    </View>
  );

  const footer = (
    <>
      <Txt variant="caption" center style={{ marginTop: spacing.xxl, maxWidth: 340, alignSelf: "center" }}>
        A personal practice drawn from history, not medical advice. It promises nothing about how long anyone lives.
      </Txt>
      <View style={styles.links}>
        <Pressable onPress={() => router.push("/legal/terms")} hitSlop={8}>
          <Txt variant="caption" color={colors.onSurfaceSecondary}>Terms</Txt>
        </Pressable>
        <Pressable onPress={() => router.push("/legal/privacy")} hitSlop={8}>
          <Txt variant="caption" color={colors.onSurfaceSecondary}>Privacy</Txt>
        </Pressable>
        <Pressable onPress={() => router.push("/legal/health-data")} hitSlop={8}>
          <Txt variant="caption" color={colors.onSurfaceSecondary}>Health data</Txt>
        </Pressable>
        <Pressable onPress={() => router.push("/legal/contact")} hitSlop={8}>
          <Txt variant="caption" color={colors.onSurfaceSecondary}>Contact</Txt>
        </Pressable>
      </View>
    </>
  );

  if (wide) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.page} testID="welcome-wide">
        <View style={styles.nav}>
          {brand}
          <View style={styles.navLinks}>
            <Pressable accessibilityRole="link" onPress={signIn} testID="welcome-login" hitSlop={8}>
              <Txt variant="label" color={colors.brandPrimary}>Sign in</Txt>
            </Pressable>
            <Button label="Create a free account" variant="ghost" small onPress={join} testID="welcome-register" />
          </View>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroWords}>
            <Txt style={styles.headlineWide} accessibilityRole="header">{HEADLINE}</Txt>
            <Txt style={styles.ledeWide}>{LEDE}</Txt>
            <View style={styles.heroActions}>
              <Button label="Try three breaths now" onPress={tryIt} style={{ paddingHorizontal: spacing.xxl }} testID="welcome-try" />
              <Txt variant="bodySm" color={colors.muted}>Under a minute.{"\n"}No account needed.</Txt>
            </View>
          </View>
          {/* A hanging scroll, with the practice moving on it. */}
          <View style={styles.scroll}>
            <Landscape scene={scene === "night" ? "dusk" : scene} veil={0.25} fadeTo={colors.surface} fadeFrom={0.25} />
            <MovingBrocades size={340} />
          </View>
        </View>

        <View style={styles.reasonsWide}>{reasons}</View>
        {lookInside}

        <View style={styles.closing}>
          <Txt variant="display" center>A first day takes under a minute</Txt>
          <Button label="Try three breaths now" onPress={tryIt} style={{ marginTop: spacing.xl, paddingHorizontal: spacing.xxl }} />
          <Pressable accessibilityRole="link" onPress={join} style={{ marginTop: spacing.lg }} hitSlop={8}>
            <Txt variant="label" color={colors.brandPrimary}>Or create a free account</Txt>
          </Pressable>
          {footer}
        </View>
      </ScrollView>
    );
  }

  return (
    <View style={styles.container}>
      <Landscape scene={scene} veil={0.3} fadeTo={colors.surface} fadeFrom={0.25} position="bottom" style={{ bottom: undefined, height: 620 + insets.top }} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xxl }]}
      >
        {brand}
        <MovingBrocades size={210} />
        <Txt variant="display" center style={styles.headline} accessibilityRole="header">{HEADLINE}</Txt>

        <Button label="Try three breaths now" onPress={tryIt} style={{ marginTop: spacing.xl, alignSelf: "stretch" }} testID="welcome-try" />
        <Txt variant="caption" center style={{ marginTop: spacing.sm }}>Under a minute. No account needed. Sit anywhere.</Txt>
        <Txt variant="body" center color={colors.onSurfaceSecondary} style={styles.lede}>{LEDE}</Txt>

        <View style={{ marginTop: spacing.xl, alignSelf: "stretch" }}>{reasons}</View>
        {lookInside}

        <Button label="Create a free account" variant="ghost" onPress={join} style={{ marginTop: spacing.xxl, alignSelf: "stretch" }} testID="welcome-register" />
        <Pressable onPress={signIn} style={{ marginTop: spacing.lg }} testID="welcome-login" hitSlop={8}>
          <Txt variant="bodySm" center>
            Already practising? <Txt variant="bodySm" color={colors.brandPrimary} style={{ fontFamily: fonts.bodySemi }}>Sign in</Txt>
          </Txt>
        </Pressable>
        {footer}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  content: { alignItems: "center", paddingHorizontal: spacing.xl, maxWidth: 560, width: "100%", alignSelf: "center" },
  brand: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  headline: { fontSize: 31, lineHeight: 36, marginTop: spacing.lg },
  lede: { marginTop: spacing.xl, maxWidth: 360 },
  reason: {
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.lg,
    marginBottom: spacing.md,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
  },
  reasonGlyph: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: colors.brandPrimary, width: 34 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg },
  cell: { flexGrow: 1, flexBasis: "45%" },
  cellWide: { flexGrow: 1, flexBasis: "30%" },
  links: { flexDirection: "row", gap: spacing.xl, marginTop: spacing.md, justifyContent: "center" },

  page: { width: "100%", maxWidth: 1160, alignSelf: "center", paddingHorizontal: 40, paddingBottom: 64 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: spacing.xl },
  navLinks: { flexDirection: "row", alignItems: "center", gap: spacing.xl },
  hero: { flexDirection: "row", alignItems: "center", gap: 64, marginTop: spacing.sm },
  heroWords: { flex: 1 },
  headlineWide: { fontFamily: fonts.displayBold, fontSize: 58, lineHeight: 62, color: colors.onSurface },
  ledeWide: { fontFamily: fonts.body, fontSize: 18, lineHeight: 29, color: colors.onSurfaceSecondary, marginTop: spacing.xl, maxWidth: 500 },
  heroActions: { flexDirection: "row", alignItems: "center", gap: spacing.xl, marginTop: spacing.xxl },
  scroll: {
    width: 420,
    height: 560,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  reasonsWide: { flexDirection: "row", gap: spacing.xl, marginTop: 72 },
  reasonWide: { flex: 1, flexDirection: "column", backgroundColor: "transparent", padding: 0, marginBottom: 0 },
  wideText: { fontSize: 15, lineHeight: 23 },
  closing: { alignItems: "center", marginTop: 96 },
});
