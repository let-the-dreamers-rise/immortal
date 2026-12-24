import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GearSix } from "@/src/components/icons";

import { Button, ErrorState, Loading, Txt } from "@/src/components/ui";
import { apiFetch, errorMessage } from "@/src/api/client";
import { notify } from "@/src/utils/feedback";
import { ReminderOffer } from "@/src/components/ReminderOffer";
import { useAuth } from "@/src/context/AuthContext";
import { colors, fonts, radius, spacing } from "@/src/theme";
import { LineageActivity } from "@/src/lineages/LineageActivity";
import { track } from "@/src/analytics/track";
import { Landscape } from "@/src/scenery/Landscape";
import { sceneForPhase } from "@/src/scenery/scenes";
import { Seal } from "@/src/scenery/Seal";
import { Almanac, type AlmanacData } from "@/src/scenery/Almanac";
import { CourseCard, CourseInvite, CourseTomorrow } from "@/src/course/CourseToday";
import type { CourseProgress } from "@/src/course/types";
import type { LineageActivity as Activity } from "@/src/lineages/types";
import { lineageNudgesFor, restoreReminder, setLineageNudges } from "@/src/utils/reminders";

const lengthOf = (p: Practice) => p.seconds || (p.time_min || 0) * 60;

// The Today screen exists to answer "what do I do now" before the question is
// asked. Everything on it is deliberately singular: one suggestion, one
// smaller alternative, one tree. A dashboard would defeat the point — a
// practitioner faced with a grid of options is back to deciding, which is the
// cost this screen was built to remove.

type Practice = {
  practice_id: string;
  title: string;
  category: string;
  time_min: number;
  seconds?: number;
  cue?: string;
  on_the_go?: boolean;
};

type Growth = {
  stage: string;
  glyph: string;
  label: string;
  line: string;
  days: number;
  next_at: number | null;
  next_label: string | null;
  progress: number;
};

type Today = {
  phase: string;
  phase_label: string;
  phase_line: string;
  logged_today: boolean;
  stage_title: string | null;
  stage_order: number | null;
  suggestion: Practice | null;
  alternative: Practice | null;
  growth: Growth;
  closing_line: string | null;
  almanac?: AlmanacData;
  /** Missing from a server older than the course. */
  course?: CourseProgress;
};

function duration(p: Practice) {
  if (p.seconds) return `${p.seconds} seconds`;
  // Long sets open as their five-minute version (see the session screen).
  if (p.time_min > 5) return `5 min, or the full ${p.time_min}`;
  return `${p.time_min} min`;
}

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { loading: authLoading, user } = useAuth();
  const [data, setData] = useState<Today | null>(null);
  const [lineages, setLineages] = useState<Activity[]>([]);
  const [toCheck, setToCheck] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [marking, setMarking] = useState(false);

  const remEnabled = user?.reminder_enabled;
  const remHour = user?.reminder_hour;
  const remMinute = user?.reminder_minute;

  // Lineage news is extra: if it fails, Today still works without it.
  const loadLineages = useCallback(async () => {
    try {
      const res = await apiFetch<{ lineages: Activity[] }>("/lineages/activity");
      setLineages(res.lineages);
      if (setLineageNudges(lineageNudgesFor(res.lineages)) && remEnabled && remHour !== undefined) {
        await restoreReminder(remHour, remMinute ?? 0);
      }
    } catch {
      // keep whatever was shown
    }
  }, [remEnabled, remHour, remMinute]);

  // A practice nobody has checked is a practice nobody can see, so the one
  // person who can check it hears about it here.
  const isModerator = !!user?.is_moderator;
  const loadToCheck = useCallback(async () => {
    if (!isModerator) return;
    try {
      setToCheck((await apiFetch<{ waiting: number }>("/admin/review/count")).waiting);
    } catch {
      // keep whatever was shown
    }
  }, [isModerator]);

  const load = useCallback(async () => {
    setError(null);
    loadLineages();
    loadToCheck();
    try {
      setData(await apiFetch<Today>("/today"));
    } catch (e) {
      // Keep what is on screen if there is something; otherwise say so.
      setError(errorMessage(e));
    }
  }, [loadLineages, loadToCheck]);

  // For a day practised away from the app: count it in one tap.
  const markDone = async () => {
    if (marking) return;
    setMarking(true);
    try {
      await apiFetch("/logs", { method: "POST", body: { body: "", nothing_happened: true, visibility: "private" } });
      track("day_counted", { from: "today" });
      await load();
    } catch (e) {
      notify("Today was not counted", errorMessage(e));
    } finally {
      setMarking(false);
    }
  };

  // Wait for the session token to be restored before fetching.
  useFocusEffect(
    useCallback(() => {
      if (!authLoading) load();
    }, [authLoading, load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const g = data?.growth;
  const scene = sceneForPhase(data?.phase);
  const course = data?.course;
  // Someone following the course gets its day as the one suggestion.
  const following = !!course && course.started && !course.paused && !course.finished;

  return (
    <View style={styles.container}>
      {/* The hour's landscape sits behind the tree and fades into the page. */}
      <Landscape
        scene={scene}
        veil={0.15}
        fadeTo={colors.surface}
        position="center"
        style={{ bottom: undefined, height: 440 + insets.top }}
      />
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <Seal text="長生" size={26} />
          <Txt variant="caption" color={colors.onSurfaceSecondary}>
            {data?.phase_label ?? ""}
          </Txt>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Settings" testID="today-settings-button" onPress={() => router.push("/settings")} hitSlop={12}>
          <GearSix size={22} color={colors.onSurfaceSecondary} weight="regular" />
        </Pressable>
      </View>

      {!data ? (
        error ? <ErrorState message={error} onRetry={load} /> : <Loading />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xxxl }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brandPrimary} />
          }
        >
          {/* The tree. Accumulated days, never a streak — a missed day costs
              nothing, so there is no number here that can punish anyone. */}
          <View style={styles.treeBlock} testID="today-growth">
            <Txt style={styles.glyph}>{g?.glyph}</Txt>
            <Txt variant="title" center style={{ marginTop: spacing.sm }}>
              {g?.label}
            </Txt>
            <Txt variant="bodySm" center color={colors.muted} style={styles.growthLine}>
              {g?.line}
            </Txt>

            {g?.next_at ? (
              <View style={styles.arcTrack}>
                <View style={[styles.arcFill, { flex: Math.max(0.02, g.progress) }]} />
                <View style={{ flex: Math.max(0.02, 1 - g.progress) }} />
              </View>
            ) : null}
            <Txt variant="caption" center color={colors.muted} style={{ marginTop: spacing.sm }}>
              {g?.days === 0
                ? "No days yet"
                : `${g?.days} ${g?.days === 1 ? "day" : "days"} of practice`}
            </Txt>
          </View>

          <View style={styles.rule} />

          {/* One suggestion. */}
          <View style={styles.body}>
            <Txt variant="bodySm" color={colors.muted} style={{ marginBottom: spacing.lg }}>
              {data.phase_line}
            </Txt>

            {data.logged_today ? (
              <View style={styles.restBlock} testID="today-complete">
                <Txt variant="title" style={{ lineHeight: 30 }}>
                  {data.closing_line}
                </Txt>
                <Txt variant="bodySm" color={colors.muted} style={{ marginTop: spacing.md }}>
                  Come back tomorrow, or sit with something else if you would like to. Neither is better.
                </Txt>
                {following && course.done_today ? (
                  <CourseTomorrow course={course} onPress={() => router.push("/course")} />
                ) : following && course.next ? (
                  <Pressable onPress={() => router.push(`/session/course-${course.next!.day}`)} style={{ marginTop: spacing.lg }} testID="today-course-still-open">
                    <Txt variant="bodySm" color={colors.brandPrimary}>
                      {`Day ${course.next.day} of the course is open too, if you would like it: ${course.next.title}.`}
                    </Txt>
                  </Pressable>
                ) : null}
                {/* A visitor who signed up after practising lands here, not on the finish screen. */}
                {data.growth.days === 1 ? <ReminderOffer /> : null}
              </View>
            ) : following || data.suggestion ? (
              <>
                {following ? <CourseCard course={course} /> : data.suggestion ? <Pressable
                  testID="today-suggestion"
                  onPress={() => router.push(`/practice/${data.suggestion!.practice_id}`)}
                  style={styles.suggestion}
                >
                  <Txt variant="caption" color={colors.brandSecondary}>
                    {duration(data.suggestion).toUpperCase()}
                    {data.suggestion.on_the_go ? " · ON THE WAY" : ""}
                  </Txt>
                  <Txt variant="display" style={styles.suggestionTitle}>
                    {data.suggestion.title}
                  </Txt>
                  {data.suggestion.cue ? (
                    <Txt variant="bodySm" color={colors.onSurfaceSecondary} style={{ marginTop: spacing.sm }}>
                      {data.suggestion.cue}
                    </Txt>
                  ) : null}
                  <Button
                    label="Begin"
                    onPress={() => router.push(`/session/${data.suggestion!.practice_id}`)}
                    style={{ marginTop: spacing.lg }}
                    testID="today-begin"
                  />
                </Pressable> : null}

                {/* Always a smaller option, so there is a way to say yes on a
                    bad day rather than only a way to fail. */}
                {data.alternative ? (
                  <Pressable
                    testID="today-alternative"
                    onPress={() => router.push(`/practice/${data.alternative!.practice_id}`)}
                    style={styles.alt}
                  >
                    <Txt variant="bodySm" color={colors.onSurfaceSecondary}>
                      {lengthOf(data.alternative) < (following ? (course.next?.minutes ?? 5) * 60 : data.suggestion ? lengthOf(data.suggestion) : 0) ? "Or something smaller" : "Or instead"} —{" "}
                      <Txt variant="bodySm" color={colors.brandPrimary}>
                        {data.alternative.title}
                      </Txt>
                      , {duration(data.alternative)}.
                    </Txt>
                  </Pressable>
                ) : null}
              </>
            ) : (
              <Txt variant="bodySm" color={colors.muted}>
                Nothing to suggest just now.
              </Txt>
            )}

            {course && !following && !course.finished ? <CourseInvite course={course} /> : null}

            {toCheck > 0 ? (
              <Pressable testID="today-to-check" onPress={() => router.push("/moderation")} style={styles.stageRow}>
                <Txt variant="caption" color={colors.warning}>WAITING FOR YOUR SAFETY CHECK</Txt>
                <Txt variant="body" style={{ marginTop: 2 }}>
                  {toCheck === 1 ? "1 thing a member wrote" : `${toCheck} things members wrote`}. Nobody else can see {toCheck === 1 ? "it" : "them"} yet.
                </Txt>
              </Pressable>
            ) : null}

            <LineageActivity items={lineages} />

            {data.stage_title ? (
              <Pressable
                testID="today-stage-link"
                onPress={() =>
                  data.stage_order ? router.push(`/stage/${data.stage_order}`) : router.push("/")
                }
                style={styles.stageRow}
              >
                <Txt variant="caption" color={colors.muted}>
                  ON THE PATH
                </Txt>
                <Txt variant="body" style={{ marginTop: 2 }}>
                  {data.stage_title}
                </Txt>
              </Pressable>
            ) : null}

            {!data.logged_today ? (
              <Pressable testID="today-mark-done" onPress={markDone} disabled={marking} style={styles.journalRow}>
                <Txt variant="bodySm" color={colors.brandPrimary}>
                  {marking ? "Counting today…" : "Practised on your own? Count today"}
                </Txt>
                <Txt variant="caption" color={colors.muted} style={{ marginTop: 2 }}>
                  Any practice counts, here or anywhere else.
                </Txt>
              </Pressable>
            ) : null}

            <Pressable
              testID="today-journal-link"
              onPress={() => router.push("/log/new")}
              style={styles.journalRow}
            >
              <Txt variant="bodySm" color={colors.brandPrimary}>
                {data.logged_today ? "Add another reflection" : "Write today's reflection"}
              </Txt>
              <Txt variant="caption" color={colors.muted} style={{ marginTop: 2 }}>
                Nothing happened today is a complete entry.
              </Txt>
            </Pressable>
          </View>

          {/* Below the day's one ask, never above it: something to read once
              the practice is chosen. */}
          {data.almanac ? <Almanac data={data.almanac} /> : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
  },
  treeBlock: { alignItems: "center", paddingTop: spacing.xl, paddingHorizontal: spacing.xl },
  glyph: {
    fontFamily: fonts.display,
    fontSize: 64,
    lineHeight: 76,
    color: colors.onSurface,
  },
  growthLine: { marginTop: spacing.xs, maxWidth: 300, lineHeight: 20 },
  arcTrack: {
    flexDirection: "row",
    height: 2,
    width: 140,
    marginTop: spacing.lg,
    backgroundColor: colors.divider,
    borderRadius: 1,
    overflow: "hidden",
  },
  arcFill: { backgroundColor: colors.brandSecondary },
  rule: {
    height: 1,
    backgroundColor: colors.divider,
    marginTop: spacing.xxl,
    marginHorizontal: spacing.xxl,
  },
  body: { paddingHorizontal: spacing.xl, paddingTop: spacing.xxl },
  suggestion: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.xl,
  },
  suggestionTitle: { fontSize: 28, lineHeight: 34, marginTop: spacing.sm },
  alt: { marginTop: spacing.lg, paddingVertical: spacing.xs },
  restBlock: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.xl,
  },
  stageRow: {
    marginTop: spacing.xxl,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  journalRow: {
    marginTop: spacing.xl,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
});
