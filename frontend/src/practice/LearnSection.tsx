// The deeper layer of a practice page: what the name means, where it comes
// from, a line from the classical text, what to expect and what people get
// wrong. Terms link to the glossary.
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { Txt } from "@/src/components/ui";
import { colors, fonts, radius, spacing } from "@/src/theme";

export type Learn = {
  hanzi: string;
  pinyin: string;
  meaning: string;
  story: string[];
  classic: { zh: string; en: string; source: string } | null;
  notice: { first_week: string; first_month: string };
  mistakes: string[];
  terms: string[];
};

export const TERM_LABELS: Record<string, string> = {
  qi: "Qi 氣",
  jing: "Jing 精",
  shen: "Shen 神",
  sanbao: "Three Treasures 三寶",
  dantian: "Dantian 丹田",
  daoyin: "Daoyin 導引",
  tuna: "Tu na 吐納",
  yangsheng: "Yangsheng 養生",
  neidan: "Neidan 內丹",
  sanjiao: "Triple Burner 三焦",
  jingluo: "Channels 經絡",
  renmai: "Ren mai 任脈",
  dumai: "Du mai 督脈",
  laogong: "Laogong 勞宮",
  jinye: "Jinye 津液",
  xin: "Xin 心",
  wuwei: "Wu wei 無為",
  jingzuo: "Jing zuo 靜坐",
  yinyang: "Yin and yang 陰陽",
};

export function LearnSection({ learn }: { learn: Learn }) {
  const router = useRouter();
  return (
    <View testID="practice-learn">
      <Heading>The story</Heading>
      {learn.story.map((para, i) => (
        <Txt key={i} variant="body" style={{ marginBottom: spacing.md }}>
          {para}
        </Txt>
      ))}

      {learn.classic ? (
        <View style={styles.classic} testID="practice-classic">
          <Txt style={styles.classicZh}>{learn.classic.zh}</Txt>
          <Txt variant="body" style={styles.classicEn}>“{learn.classic.en}”</Txt>
          <Txt variant="caption" color={colors.muted} style={{ marginTop: spacing.sm }}>
            {learn.classic.source}
          </Txt>
        </View>
      ) : null}

      <Heading>What you may notice</Heading>
      <View style={styles.notice}>
        <Txt variant="label" color={colors.brandPrimary}>The first week</Txt>
        <Txt variant="body" style={{ marginTop: 2 }}>{learn.notice.first_week}</Txt>
        <Txt variant="label" color={colors.brandPrimary} style={{ marginTop: spacing.md }}>The first month</Txt>
        <Txt variant="body" style={{ marginTop: 2 }}>{learn.notice.first_month}</Txt>
        <Txt variant="caption" color={colors.muted} style={{ marginTop: spacing.md }}>
          Common experiences, not promises. Everyone is different.
        </Txt>
      </View>

      <Heading>Common mistakes</Heading>
      {learn.mistakes.map((m, i) => (
        <View key={i} style={styles.mistake}>
          <View style={styles.dot} />
          <Txt variant="body" style={{ flex: 1 }}>{m}</Txt>
        </View>
      ))}

      {learn.terms.length ? (
        <>
          <Heading>Words in this practice</Heading>
          <View style={styles.terms}>
            {learn.terms.map((t) => (
              <Pressable
                key={t}
                accessibilityRole="link"
                onPress={() => router.push({ pathname: "/glossary", params: { term: t } })}
                style={styles.term}
                testID={`practice-term-${t}`}
              >
                <Txt variant="bodySm" color={colors.brandPrimary}>{TERM_LABELS[t] ?? t}</Txt>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

function Heading({ children }: { children: string }) {
  return (
    <Txt variant="caption" color={colors.brandPrimary} style={{ marginTop: spacing.xl, marginBottom: spacing.sm }}>
      {children.toUpperCase()}
    </Txt>
  );
}

const styles = StyleSheet.create({
  classic: {
    marginTop: spacing.sm,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderLeftWidth: 3,
    borderLeftColor: colors.seal,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.sm,
  },
  classicZh: { fontSize: 20, lineHeight: 32, color: colors.ink, letterSpacing: 1 },
  classicEn: { marginTop: spacing.sm, fontFamily: fonts.displayRegular, fontSize: 19, lineHeight: 26, fontStyle: "italic" },
  notice: { padding: spacing.lg, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md },
  mistake: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, marginBottom: spacing.sm },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.seal, marginTop: 9 },
  terms: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  term: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
