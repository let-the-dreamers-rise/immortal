// How the twelve-week course appears on Today. It is always one thing: the
// day that is waiting, or tomorrow's day once today's is done, or, for
// someone who has not begun, a single invitation.
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { Button, Txt } from "@/src/components/ui";
import { CaretRight } from "@/src/components/icons";
import { colors, fonts, radius, spacing } from "@/src/theme";
import type { CourseDay, CourseProgress } from "./types";

/** Seven marks, one per day of the week. Filled ones are done. */
export function WeekMarks({ done, total = 7 }: { done: number; total?: number }) {
  return (
    <View style={styles.marks} accessible accessibilityLabel={`${done} of ${total} days of this week done`}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.mark, i < done && styles.markDone]} />
      ))}
    </View>
  );
}

const dayInWeek = (d: CourseDay) => ((d.day - 1) % 7) + 1;

/** Today's day of the course, in the place of the daily suggestion. */
export function CourseCard({ course }: { course: CourseProgress }) {
  const router = useRouter();
  const d = course.next;
  if (!d) return null;
  return (
    <View style={styles.card} testID="today-course">
      <Pressable accessibilityRole="button" onPress={() => router.push("/course")} testID="today-course-open">
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Txt variant="caption" color={colors.brandSecondary}>
              {`WEEK ${d.week} · ${d.week_title.toUpperCase()}`}
            </Txt>
            <Txt variant="caption" color={colors.muted} style={{ marginTop: 3 }}>
              {`DAY ${d.day} OF ${course.total_days} · ${d.minutes} MIN`}
            </Txt>
          </View>
          <Txt style={styles.hanzi}>{d.week_hanzi}</Txt>
        </View>
        {course.welcome_back ? (
          <Txt variant="bodySm" color={colors.brandPrimary} style={{ marginTop: spacing.md }} testID="course-welcome-back">
            {course.welcome_back}
          </Txt>
        ) : null}
        <Txt variant="display" style={styles.title}>{d.title}</Txt>
        <Txt variant="bodySm" color={colors.onSurfaceSecondary} style={{ marginTop: spacing.sm }}>{d.notice}</Txt>
        <WeekMarks done={dayInWeek(d) - 1} />
      </Pressable>
      <Button
        label="Begin"
        onPress={() => router.push(`/session/course-${d.day}`)}
        style={{ marginTop: spacing.lg }}
        testID="today-begin"
      />
    </View>
  );
}

/** What comes next, shown once today's day is done. */
export function CourseTomorrow({ course, onPress }: { course: CourseProgress; onPress?: () => void }) {
  const d = course.next;
  if (course.finished) {
    return (
      <View style={styles.next} testID="course-finished">
        <Txt variant="caption" color={colors.brandSecondary}>TWELVE WEEKS</Txt>
        <Txt variant="title" style={{ marginTop: spacing.xs }}>You kept all of it.</Txt>
        <Txt variant="bodySm" style={{ marginTop: spacing.xs }}>
          {`${course.total_days} days, one at a time. Every one of them is yours to come back to, and the Path goes on from here.`}
        </Txt>
      </View>
    );
  }
  if (!d) return null;
  return (
    <Pressable style={styles.next} onPress={onPress} disabled={!onPress} testID="course-tomorrow">
      <Txt variant="caption" color={colors.brandSecondary}>
        {`TOMORROW · DAY ${d.day}${d.light ? " · A LIGHT ONE" : ""}`}
      </Txt>
      <Txt variant="title" style={{ marginTop: spacing.xs }}>{d.title}</Txt>
      <Txt variant="bodySm" style={{ marginTop: spacing.xs }}>{d.notice}</Txt>
    </Pressable>
  );
}

/** One line under Today, for someone who has not begun, or has set the course aside. */
export function CourseInvite({ course }: { course: CourseProgress }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push("/course")}
      style={[styles.next, styles.row, { marginTop: spacing.xl }]}
      testID="course-invite"
    >
      <View style={{ flex: 1 }}>
        <Txt variant="caption" color={colors.brandSecondary}>TWELVE WEEKS, FIVE MINUTES A DAY</Txt>
        <Txt variant="title" style={{ marginTop: spacing.xs }}>
          {course.started ? "Pick the course up again" : "Start from the very beginning"}
        </Txt>
        <Txt variant="bodySm" style={{ marginTop: spacing.xs }}>
          {course.started
            ? `Day ${course.next?.day} is where you left it.`
            : "One small new thing each day. It waits for you if you miss one."}
        </Txt>
      </View>
      <CaretRight size={18} color={colors.brandSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.lg, padding: spacing.xl },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  hanzi: { fontFamily: fonts.display, fontSize: 38, lineHeight: 46, color: colors.brandSecondary },
  title: { fontSize: 28, lineHeight: 34, marginTop: spacing.md },
  marks: { flexDirection: "row", gap: 6, marginTop: spacing.lg },
  mark: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.brandTertiary },
  markDone: { backgroundColor: colors.brandPrimary },
  next: {
    alignSelf: "stretch",
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
});
