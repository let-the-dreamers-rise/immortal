// The twelve-week course: where you are, what today is, and what is coming.
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CaretLeft, Check } from "@/src/components/icons";

import { Button, ErrorState, Loading, Txt } from "@/src/components/ui";
import { apiFetch, errorMessage } from "@/src/api/client";
import { goBack } from "@/src/utils/navigation";
import { notify } from "@/src/utils/feedback";
import { useLoadOnView } from "@/src/utils/layout";
import { CourseTomorrow } from "@/src/course/CourseToday";
import type { CourseDay, CourseProgress, CourseWeek } from "@/src/course/types";
import { Landscape } from "@/src/scenery/Landscape";
import { colors, fonts, spacing } from "@/src/theme";

type Course = { progress: CourseProgress; weeks: CourseWeek[] };

export default function CourseScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [data, setData] = useState<Course | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The week in progress starts open; after that the reader decides.
  const [open, setOpen] = useState<number | null | undefined>(undefined);
  const [pausing, setPausing] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await apiFetch<Course>("/course"));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useLoadOnView(load);

  const setPaused = async (paused: boolean) => {
    if (pausing) return;
    setPausing(true);
    try {
      await apiFetch("/course/pause", { method: "POST", body: { paused } });
      await load();
    } catch (e) {
      notify("That did not save", errorMessage(e));
    } finally {
      setPausing(false);
    }
  };

  const back = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPress={() => goBack(router)}
      hitSlop={12}
      style={{ paddingHorizontal: spacing.xl, paddingTop: insets.top + spacing.sm, paddingBottom: spacing.sm, alignSelf: "flex-start" }}
      testID="course-back"
    >
      <CaretLeft size={22} color={colors.onSurface} weight="bold" />
    </Pressable>
  );

  if (!data) {
    return (
      <View style={styles.container}>
        {back}
        {error ? <ErrorState message={error} onRetry={load} /> : <Loading />}
      </View>
    );
  }

  const p = data.progress;
  const shown = open === undefined ? p.week : open;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: insets.bottom + spacing.xxxl }} showsVerticalScrollIndicator={false}>
        {/* Inside the scroll, so the picture leaves with the top of the page. */}
        <Landscape scene="dawn" veil={0.25} fadeTo={colors.surface} position="center" style={{ bottom: undefined, marginHorizontal: -spacing.xl, height: 360 + insets.top }} />
        <View style={{ marginHorizontal: -spacing.xl }}>{back}</View>
        <Txt variant="caption" color={colors.onSurfaceSecondary} style={{ marginTop: spacing.lg }}>TWELVE WEEKS</Txt>
        <Txt variant="display" style={{ marginTop: spacing.xs }}>Five minutes a day</Txt>
        <Txt variant="body" color={colors.onSurfaceSecondary} style={{ marginTop: spacing.sm }}>
          {p.finished
            ? "You have been all the way through. Any day is open to you again."
            : p.started
              ? "One new day opens each day you come. If you miss some, they wait."
              : "Eighty-four small sessions from the Daoist practices of nourishing life, in an order a beginner can follow. No experience, no mat, no catching up."}
        </Txt>

        {/* Every day of the course at once: twelve short rows, filled as they are kept. */}
        <View style={styles.grove} accessible accessibilityLabel={`${p.days_done} of ${p.total_days} days done`} testID="course-marks">
          {data.weeks.map((w) => (
            <View key={w.week} style={styles.groveWeek}>
              {w.days.map((d) => (
                <View
                  key={d.day}
                  style={[styles.dot, !!d.done_on && styles.dotDone, d.day === p.next?.day && !p.done_today && styles.dotNext]}
                />
              ))}
            </View>
          ))}
        </View>
        <Txt variant="bodySm" color={colors.muted} style={{ marginTop: spacing.sm }} testID="course-count">
          {p.started ? `${p.days_done} of ${p.total_days} days · week ${p.week} of ${p.total_weeks}` : `${p.total_days} days · ${p.total_weeks} weeks`}
        </Txt>

        {p.done_today || p.finished ? (
          <CourseTomorrow course={p} />
        ) : p.next ? (
          <View style={{ marginTop: spacing.lg }}>
            {p.welcome_back ? (
              <Txt variant="bodySm" color={colors.brandPrimary} style={{ marginBottom: spacing.md }}>{p.welcome_back}</Txt>
            ) : null}
            <Button
              label={`Begin day ${p.next.day}: ${p.next.title}`}
              onPress={() => router.push(`/session/course-${p.next!.day}`)}
              testID="course-begin"
            />
          </View>
        ) : null}

        <View style={{ marginTop: spacing.xl }}>
          {data.weeks.map((w) => (
            <Week
              key={w.week}
              week={w}
              open={shown === w.week}
              progress={p}
              onToggle={() => setOpen(shown === w.week ? null : w.week)}
              onDay={(d) => router.push(`/session/course-${d.day}`)}
            />
          ))}
        </View>

        {p.started && !p.finished ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setPaused(!p.paused)}
            disabled={pausing}
            style={{ marginTop: spacing.xl, paddingVertical: spacing.sm }}
            testID="course-pause"
          >
            <Txt variant="bodySm" color={colors.brandPrimary} center>
              {p.paused ? "Put the course back on Today" : "Take the course off Today for now"}
            </Txt>
            <Txt variant="caption" center style={{ marginTop: 2 }}>Your place is kept either way.</Txt>
          </Pressable>
        ) : null}

        <Txt variant="caption" center style={{ marginTop: spacing.xl, lineHeight: 16 }}>
          These are traditional practices, offered for exploration and not as medical advice. Leave out any step that hurts.
        </Txt>
      </ScrollView>
    </View>
  );
}

function Week({
  week,
  open,
  progress,
  onToggle,
  onDay,
}: {
  week: CourseWeek;
  open: boolean;
  progress: CourseProgress;
  onToggle: () => void;
  onDay: (d: CourseDay) => void;
}) {
  const done = week.days.filter((d) => d.done_on).length;
  const complete = done === week.days.length;
  return (
    <View style={styles.week}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={styles.weekHead}
        testID={`course-week-${week.week}`}
      >
        <Txt style={[styles.hanzi, complete && { color: colors.brandPrimary }]}>{week.hanzi}</Txt>
        <View style={{ flex: 1 }}>
          <Txt variant="caption" color={colors.brandSecondary}>{`WEEK ${week.week}`}</Txt>
          <Txt variant="title" style={{ fontSize: 21 }}>{week.title}</Txt>
        </View>
        {complete ? (
          <Check size={18} color={colors.brandPrimary} weight="bold" />
        ) : done ? (
          <Txt variant="caption">{`${done} of ${week.days.length}`}</Txt>
        ) : null}
      </Pressable>

      {open ? (
        <View style={{ paddingBottom: spacing.lg }}>
          <Txt variant="caption" color={colors.muted}>{`${week.pinyin} · ${week.meaning}`}</Txt>
          <Txt variant="body" color={colors.onSurfaceSecondary} style={{ marginTop: spacing.sm }}>{week.about}</Txt>
          <View style={styles.classic}>
            <Txt variant="body">{week.classic.zh}</Txt>
            <Txt variant="bodySm" style={{ marginTop: spacing.xs, fontStyle: "italic" }}>{week.classic.en}</Txt>
            <Txt variant="caption" style={{ marginTop: spacing.xs }}>{week.classic.source}</Txt>
          </View>
          {week.days.map((d) => {
            const isNext = d.day === progress.next?.day && !progress.done_today;
            const available = !!d.done_on || isNext;
            return (
              <Pressable
                key={d.day}
                accessibilityRole="button"
                accessibilityState={{ disabled: !available }}
                accessibilityLabel={`Day ${d.day}, ${d.title}${d.done_on ? ", done" : isNext ? ", ready" : ", later"}`}
                disabled={!available}
                onPress={() => onDay(d)}
                style={styles.day}
                testID={`course-day-${d.day}`}
              >
                <View style={[styles.dayMark, !!d.done_on && styles.dotDone, isNext && styles.dayNext]}>
                  {d.done_on ? (
                    <Check size={12} color={colors.onBrandPrimary} weight="bold" />
                  ) : (
                    <Txt variant="caption" color={isNext ? colors.brandPrimary : colors.muted} style={{ letterSpacing: 0 }}>{d.day}</Txt>
                  )}
                </View>
                <Txt variant="body" color={available ? colors.onSurface : colors.muted} style={{ flex: 1 }}>{d.title}</Txt>
                <Txt variant="caption">{d.done_on ? "Again" : `${d.minutes} min`}</Txt>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  grove: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.xl },
  groveWeek: { flex: 1, gap: 4 },
  dot: { height: 8, borderRadius: 2, backgroundColor: colors.brandTertiary },
  dotDone: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
  dotNext: { backgroundColor: colors.seal },
  week: { borderTopWidth: 1, borderTopColor: colors.divider },
  weekHead: { flexDirection: "row", alignItems: "center", gap: spacing.lg, paddingVertical: spacing.lg },
  hanzi: { fontFamily: fonts.display, fontSize: 32, lineHeight: 40, width: 38, textAlign: "center", color: colors.brandSecondary },
  classic: { marginVertical: spacing.lg, paddingLeft: spacing.lg, borderLeftWidth: 2, borderLeftColor: colors.brandTertiary },
  day: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 44 },
  dayMark: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  dayNext: { borderColor: colors.brandPrimary, borderWidth: 2 },
});
