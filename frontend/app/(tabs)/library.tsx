import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Clock } from "@/src/components/icons";

import { Chip, EmptyState, ErrorState, Loading, Txt } from "@/src/components/ui";
import { apiFetch, errorMessage, mediaUri } from "@/src/api/client";
import { colors, radius, spacing } from "@/src/theme";
import { PracticeCover } from "@/src/practice/PracticeCover";
import { useColumnWidth } from "@/src/utils/layout";

const GAP = spacing.md;

type Practice = {
  practice_id: string;
  seconds?: number;
  title: string;
  tradition: string;
  category: string;
  difficulty: string;
  time_min: number;
  illustration_url: string;
  has_illustration: boolean;
};

// How much time someone has is the first question, not which school.
const LENGTHS = [
  { key: "all", label: "Any length" },
  { key: "quick", label: "5 min or less" },
  { key: "longer", label: "Longer sets" },
  { key: "daily", label: "Ways of living" },
];

function lengthOf(p: Practice) {
  if (p.seconds || (p.time_min > 0 && p.time_min <= 5)) return "quick";
  return p.time_min > 0 ? "longer" : "daily";
}
const DIFFICULTIES = [
  { key: "all", label: "Any level" },
  { key: "beginner", label: "Beginner" },
  { key: "intermediate", label: "Intermediate" },
];

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const cardW = (useColumnWidth() - spacing.xl * 2 - GAP) / 2;
  const [length, setLength] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [items, setItems] = useState<Practice[] | null>(null);
  const [mode, setMode] = useState<"practices" | "teachings">("practices");
  const [teachings, setTeachings] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [teachingsError, setTeachingsError] = useState<string | null>(null);
  // Only the newest filter's answer may fill the list: on a slow connection
  // an older one can arrive last.
  const latest = useRef(0);

  const load = useCallback(async () => {
    const mine = ++latest.current;
    setItems(null);
    setError(null);
    try {
      const res = await apiFetch<{ practices: Practice[] }>(
        `/practices?tradition=dao&difficulty=${difficulty}`
      );
      if (mine === latest.current) setItems(res.practices);
    } catch (e) {
      if (mine === latest.current) setError(errorMessage(e));
    }
  }, [difficulty]);

  useEffect(() => {
    load();
  }, [load]);

  const shown = items && (length === "all" ? items : items.filter((p) => lengthOf(p) === length));

  const loadTeachings = useCallback(async () => {
    setTeachingsError(null);
    try {
      setTeachings((await apiFetch<{ teachings: any[] }>("/teachings")).teachings);
    } catch (e) {
      setTeachingsError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    loadTeachings();
  }, [loadTeachings]);

  const TGRADS: [string, string][] = [
    ["#8C9A86", "#5E6C58"],
    ["#C7A97C", "#8C7A6B"],
    ["#6A7B82", "#3D4A4F"],
  ];

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Txt variant="title" style={{ fontSize: 22 }}>Library</Txt>
        <View style={styles.segment}>
          <Pressable onPress={() => setMode("practices")} style={[styles.segBtn, mode === "practices" && styles.segBtnActive]} testID="library-tab-practices">
            <Txt variant="label" color={mode === "practices" ? colors.onSurface : colors.muted}>Practices</Txt>
          </Pressable>
          <Pressable onPress={() => setMode("teachings")} style={[styles.segBtn, mode === "teachings" && styles.segBtnActive]} testID="library-tab-teachings">
            <Txt variant="label" color={mode === "teachings" ? colors.onSurface : colors.muted}>Teachings</Txt>
          </Pressable>
        </View>
        {mode === "practices" ? (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {LENGTHS.map((t) => (
                <Chip key={t.key} label={t.label} active={length === t.key} onPress={() => setLength(t.key)} testID={`filter-length-${t.key}`} />
              ))}
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {DIFFICULTIES.map((d) => (
                <Chip key={d.key} label={d.label} active={difficulty === d.key} onPress={() => setDifficulty(d.key)} testID={`filter-difficulty-${d.key}`} />
              ))}
            </ScrollView>
          </>
        ) : null}
      </View>

      {mode === "teachings" ? (
        <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: insets.bottom + spacing.xl }} showsVerticalScrollIndicator={false}>
          <Txt variant="bodySm" style={{ marginBottom: spacing.lg }}>
            Historical Daoist ideas behind the path — explored as philosophy and personal reflection, never medical advice.
          </Txt>
          {teachingsError ? <ErrorState message={teachingsError} onRetry={loadTeachings} /> : null}
          {teachings.map((t, i) => (
            <Pressable key={t.teaching_id} style={styles.teachingCard} onPress={() => router.push(`/teaching/${t.teaching_id}`)} testID={`teaching-${t.teaching_id}`}>
              <View style={styles.teachingArt}>
                <LinearGradient colors={TGRADS[i % 3]} style={StyleSheet.absoluteFill} />
                <Txt style={{ fontFamily: "CormorantGaramond-Bold", fontSize: t.chinese.length > 1 ? 30 : 40, lineHeight: 44, color: "rgba(247,245,240,0.95)" }} numberOfLines={1}>{t.chinese}</Txt>
              </View>
              <View style={{ flex: 1, marginLeft: spacing.lg }}>
                <Txt variant="caption" color={colors.brandSecondary}>{t.category.toUpperCase()}</Txt>
                <Txt variant="title" style={{ fontSize: 19, marginTop: 2 }}>{t.title}</Txt>
                <Txt variant="bodySm" numberOfLines={2} style={{ marginTop: 2 }}>{t.subtitle}</Txt>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      ) : !shown && error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !shown ? (
        <Loading />
      ) : shown.length === 0 ? (
        <EmptyState title="Nothing here yet" body="No practices found for this filter. Try another length or level." />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(p) => p.practice_id}
          numColumns={2}
          columnWrapperStyle={{ gap: GAP, paddingHorizontal: spacing.xl }}
          contentContainerStyle={{ paddingTop: spacing.lg, paddingBottom: insets.bottom + spacing.xl, gap: GAP }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <Pressable
              testID={`practice-card-${item.practice_id}`}
              style={{ width: cardW }}
              onPress={() => router.push(`/practice/${item.practice_id}`)}
            >
              <View style={[styles.thumb, { width: cardW, height: cardW * 0.82 }]}>
                {item.has_illustration ? (
                  <Image
                    source={{ uri: mediaUri(item.illustration_url) }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    transition={300}
                  />
                ) : (
                  <PracticeCover practiceId={item.practice_id} size={cardW * 0.7} style={StyleSheet.absoluteFillObject} />
                )}
              </View>
              <Txt variant="label" numberOfLines={2} style={{ marginTop: spacing.sm }}>{item.title}</Txt>
              <View style={styles.metaRow}>
                <Txt variant="caption">{item.category.toUpperCase()}</Txt>
                {item.time_min > 0 ? (
                  <View style={styles.time}>
                    <Clock size={12} color={colors.muted} weight="regular" />
                    <Txt variant="caption" style={{ marginLeft: 3 }}>{item.seconds ? `${item.seconds}s` : `${item.time_min}m`}</Txt>
                  </View>
                ) : null}
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  chipRow: { gap: spacing.sm, paddingVertical: spacing.xs, paddingRight: spacing.xl },
  segment: { flexDirection: "row", marginTop: spacing.md, backgroundColor: colors.surfaceSecondary, borderRadius: radius.pill, padding: 4 },
  segBtn: { flex: 1, alignItems: "center", paddingVertical: 9, borderRadius: radius.pill },
  segBtnActive: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  teachingCard: { flexDirection: "row", alignItems: "center", backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.md },
  teachingArt: { width: 76, height: 76, borderRadius: radius.md, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  thumb: {
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: colors.surfaceTertiary,
  },
  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 },
  time: { flexDirection: "row", alignItems: "center" },
});
