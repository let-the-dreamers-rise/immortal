// The day's almanac: which of the 24 solar terms it is, which double hour,
// and one classical line. Small things a practitioner in China would have
// known without looking.
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Txt } from "@/src/components/ui";
import { colors, fonts, radius, spacing } from "@/src/theme";

export type AlmanacData = {
  solar_term: {
    hanzi: string;
    pinyin: string;
    name: string;
    note: string;
    index: number;
    next: { hanzi: string; name: string; month: number; day: number };
  };
  shichen: { hanzi: string; animal: string; organ: string; note: string; hours: string };
  classic: { zh: string; en: string; source: string };
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function Almanac({ data }: { data: AlmanacData }) {
  const [open, setOpen] = useState(false);
  const { solar_term: term, shichen, classic } = data;
  return (
    <View style={styles.card} testID="today-almanac">
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityLabel={`${term.name}, solar term ${term.index + 1} of 24. ${open ? "Hide" : "Show"} more`}
        style={styles.termRow}
        testID="today-almanac-term"
      >
        <Txt style={styles.termHanzi}>{term.hanzi}</Txt>
        <View style={{ flex: 1 }}>
          <Txt variant="caption" color={colors.seal}>SOLAR TERM {term.index + 1} OF 24</Txt>
          <Txt variant="title" style={{ marginTop: 2 }}>{term.name}</Txt>
          <Txt variant="caption" color={colors.muted}>{term.pinyin}</Txt>
        </View>
      </Pressable>
      <Txt variant="bodySm" color={colors.onSurfaceSecondary} style={{ marginTop: spacing.sm }}>
        {term.note}
      </Txt>
      {open ? (
        <Txt variant="caption" color={colors.muted} style={{ marginTop: spacing.xs }}>
          Next: {term.next.hanzi} {term.next.name}, about {term.next.day} {MONTHS[term.next.month - 1]}. The terms follow the
          sun and describe Northern Hemisphere seasons.
        </Txt>
      ) : null}

      <View style={styles.rule} />

      <View style={styles.hourRow} testID="today-almanac-hour">
        <Txt style={styles.hourHanzi}>{shichen.hanzi}</Txt>
        <View style={{ flex: 1 }}>
          <Txt variant="label">
            Hour of the {shichen.animal} · {shichen.hours}
          </Txt>
          <Txt variant="bodySm" color={colors.onSurfaceSecondary} style={{ marginTop: 2 }}>
            {shichen.note}
          </Txt>
          {open ? (
            <Txt variant="caption" color={colors.muted} style={{ marginTop: 2 }}>
              In the traditional organ clock this hour belongs to the {shichen.organ}. A traditional idea, not physiology.
            </Txt>
          ) : null}
        </View>
      </View>

      <View style={styles.rule} />

      <View testID="today-almanac-classic">
        <Txt style={styles.classicZh}>{classic.zh}</Txt>
        <Txt style={styles.classicEn}>“{classic.en}”</Txt>
        <Txt variant="caption" color={colors.muted} style={{ marginTop: 4 }}>
          {classic.source}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: "rgba(247,245,240,0.86)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  termRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  termHanzi: { fontSize: 34, lineHeight: 42, color: colors.ink, letterSpacing: 2 },
  hourRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  hourHanzi: { fontSize: 22, lineHeight: 28, color: colors.seal, minWidth: 48 },
  rule: { height: 1, backgroundColor: colors.divider, marginVertical: spacing.md },
  classicZh: { fontSize: 18, lineHeight: 28, color: colors.ink, letterSpacing: 1 },
  classicEn: { fontFamily: fonts.displayRegular, fontSize: 18, lineHeight: 24, fontStyle: "italic", marginTop: 4, color: colors.onSurface },
});
