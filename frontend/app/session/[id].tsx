// A guided session: the practice, one step at a time, with a quiet timer,
// and one tap at the end to count the day.
//
// Before this, the core loop was "read an article, remember the steps, then
// write a journal entry to get credit". That is three chances to give up, and
// the person this app is for (busy, easily put off) takes the first one.
// Here the phone holds the steps and the time, the screen stays awake, and
// the day is counted with or without a word written.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import * as Haptics from "expo-haptics";
import * as Speech from "expo-speech";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { CaretLeft, Pause, Play, SkipForward } from "@/src/components/icons";

import { Button, Chip, ErrorState, Loading, Txt } from "@/src/components/ui";
import { apiFetch, errorMessage } from "@/src/api/client";
import { goBack } from "@/src/utils/navigation";
import { ReminderOffer } from "@/src/components/ReminderOffer";
import { useAuth } from "@/src/context/AuthContext";
import { shareApp } from "@/src/utils/share";
import { rememberGuestPractice } from "@/src/utils/guestPractice";
import { MoveFigure } from "@/src/practice/figure/MoveFigure";
import { moveFor, stillsFor } from "@/src/practice/figure/moves";
import { SafetyDetails, type Safety } from "@/src/safety/SafetyDetails";
import { StepDetailCard, type StepDetail } from "@/src/practice/StepDetail";
import { CourseTomorrow } from "@/src/course/CourseToday";
import { courseDayOf, type CourseProgress } from "@/src/course/types";
import { track } from "@/src/analytics/track";
import { Landscape } from "@/src/scenery/Landscape";
import { sceneForHour } from "@/src/scenery/scenes";
import { useSoundscape } from "@/src/scenery/useSoundscape";
import { colors, fonts, radius, spacing } from "@/src/theme";

type Practice = {
  practice_id: string;
  title: string;
  time_min: number;
  seconds?: number;
  instructions: string[];
  /** Relative length of each step; without it the time is split evenly. */
  step_weights?: number[];
  step_details?: (StepDetail | null)[];
  /** A course day borrows its steps from several practices; this says which figure goes with each. */
  figures?: { practice_id: string; step: number }[];
  /** Course days only. */
  day?: number;
  week?: number;
  notice?: string;
  safety_note?: string | null;
  safety?: Safety;
  teacher_only?: boolean;
  /** How long the short version is, when five minutes is too much to start with. */
  short_seconds?: number;
};

// A step that itself says how to breathe gets no separate breath cue under
// the figure, so the two can never disagree.
const SAYS_HOW_TO_BREATHE = /\b(breathe|breath|breathing|inhale|exhale|in-breath|out-breath)\b/i;

type Growth = { label: string; line: string; days: number; glyph: string };

const MOODS = [
  { key: "still", label: "Still" },
  { key: "open", label: "Open" },
  { key: "light", label: "Light" },
  { key: "tired", label: "Tired" },
  { key: "restless", label: "Restless" },
];

function clock(sec: number) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const SHORT_SECONDS = 5 * 60;

function say(text: string) {
  Speech.stop();
  Speech.speak(text, { rate: 0.9, pitch: 1.0 });
}

function tap() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

const KEEP_AWAKE_TAG = "session";

export default function Session() {
  // Keep the screen on. A browser can refuse (a hidden tab, no permission);
  // that only means the screen may dim, so the refusal is not an error.
  useEffect(() => {
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    return () => {
      Promise.resolve()
        .then(() => deactivateKeepAwake(KEEP_AWAKE_TAG))
        .catch(() => {});
    };
  }, []);
  const { id, stage } = useLocalSearchParams<{ id: string; stage?: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { height } = useWindowDimensions();

  const [p, setP] = useState<Practice | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [phase, setPhase] = useState<"ready" | "running" | "paused" | "finish" | "saved">("ready");
  const [elapsed, setElapsed] = useState(0);
  const [manualStep, setManualStep] = useState<number | null>(null);
  const [body, setBody] = useState("");
  const [mood, setMood] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [growth, setGrowth] = useState<Growth | null>(null);
  const courseDay = courseDayOf(id);
  const [course, setCourse] = useState<CourseProgress | null>(null);
  const [logId, setLogId] = useState<string | null>(null);
  const [noteState, setNoteState] = useState<"idle" | "saving" | "saved">("idle");
  // The app promises five minutes, so every long set starts as its
  // five-minute version, on the Path too; the full length is one tap away and
  // either one counts the day.
  const [short, setShort] = useState(true);
  // Steps read aloud, so the eyes can close and nobody has to read mid-practice.
  const [voice, setVoice] = useState(true);
  // The picture matches the hour the session starts in, and stays put.
  const [scene] = useState(() => sceneForHour(new Date().getHours()));
  const sound = useSoundscape(phase === "running");

  // Wall-clock based, so a locked screen or a busy JS thread cannot slow the
  // timer down: elapsed = time already banked + time since the last start.
  const banked = useRef(0);
  const startedAt = useRef<number | null>(null);

  const load = useCallback(async () => {
    setLoadErr(null);
    try {
      setP((await apiFetch<{ practice: Practice }>(courseDay ? `/course/days/${courseDay}` : `/practices/${id}`)).practice);
    } catch (e) {
      setLoadErr(errorMessage(e));
    }
  }, [id, courseDay]);

  useEffect(() => {
    load();
  }, [load]);

  const shortSeconds = p?.short_seconds ?? SHORT_SECONDS;
  const total = useMemo(() => {
    if (!p) return 300;
    if (p.seconds) return p.seconds;
    const full = Math.max(60, (p.time_min || 5) * 60);
    return short ? Math.min(full, shortSeconds) : full;
  }, [p, short, shortSeconds]);
  const canShorten = !!p && !p.seconds && (p.time_min || 0) * 60 > shortSeconds;

  const steps = p?.instructions?.length ? p.instructions : ["Rest the attention on the breath."];
  // Each step ends at its share of the total, weighted by how long it takes:
  // three slow breaths need longer than "rest a palm on the belly".
  const weights = steps.map((_, i) => Math.max(0.1, p?.step_weights?.[i] ?? 1));
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const stepEnds = weights.reduce<number[]>((acc, w) => [...acc, (acc[acc.length - 1] ?? 0) + (w / weightSum) * total], []);
  const firstOpen = stepEnds.findIndex((end) => elapsed < end);
  const autoStep = firstOpen === -1 ? steps.length - 1 : firstOpen;
  const step = manualStep !== null ? Math.max(manualStep, autoStep) : autoStep;
  const remaining = total - elapsed;

  useEffect(() => {
    if (phase !== "running") return;
    const t = setInterval(() => {
      const now = Date.now();
      const e = banked.current + (startedAt.current ? (now - startedAt.current) / 1000 : 0);
      setElapsed(Math.min(e, total));
      if (e >= total) {
        banked.current = total;
        startedAt.current = null;
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setPhase("finish");
      }
    }, 250);
    return () => clearInterval(t);
  }, [phase, total]);

  // A gentle tap on each new step, so the eyes can stay closed.
  const lastStep = useRef(0);
  const [showHow, setShowHow] = useState(false);
  const [showSafety, setShowSafety] = useState(false);
  const scroller = useRef<ScrollView>(null);
  const safetyY = useRef(0);
  const toggleSafety = () => {
    setShowSafety(!showSafety);
    // It opens below the fold, so bring it up to where it can be read.
    if (!showSafety) setTimeout(() => scroller.current?.scrollTo({ y: safetyY.current, animated: true }), 60);
  };
  useEffect(() => {
    if (phase === "running" && step !== lastStep.current) {
      tap();
      if (voice) say(steps[step]);
    }
    lastStep.current = step;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, phase]);

  // A spoken close, so someone with closed eyes knows the time is up.
  useEffect(() => {
    if (phase === "finish") {
      track("practice_finished", {
        practice_id: id,
        seconds: Math.round(banked.current || elapsed),
        guest: !user,
        short,
      });
    }
    if (phase === "finish" && voice) say("That is the practice. Open your eyes when you are ready.");
    // The day counts the moment the practice ends. Asking for one more tap
    // lost every day where someone simply closed the app on this screen.
    if (phase === "finish" && user) save();
    if (phase === "finish" && !user) rememberGuestPractice(String(id), banked.current || elapsed);
    if (phase === "paused" || phase === "saved") Speech.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  useEffect(() => () => void Speech.stop(), []);

  // Coming back to the app re-reads the clock at once.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active" && startedAt.current) {
        setElapsed(Math.min(total, banked.current + (Date.now() - startedAt.current) / 1000));
      }
    });
    return () => sub.remove();
  }, [total]);

  const start = () => {
    if (phase === "ready") track("practice_started", { practice_id: id, guest: !user, short });
    if (phase === "ready" && voice) say(steps[step]);
    startedAt.current = Date.now();
    setPhase("running");
    tap();
  };
  const pause = () => {
    if (startedAt.current) banked.current += (Date.now() - startedAt.current) / 1000;
    startedAt.current = null;
    setPhase("paused");
  };
  const next = () => {
    if (step >= steps.length - 1) return finishEarly();
    setManualStep(step + 1);
    tap();
  };
  const finishEarly = () => {
    if (startedAt.current) banked.current += (Date.now() - startedAt.current) / 1000;
    startedAt.current = null;
    setElapsed(banked.current);
    setPhase("finish");
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setSaveErr(null);
    try {
      const res = await apiFetch<{ growth: Growth; log: { log_id: string }; course?: CourseProgress }>("/logs", {
        method: "POST",
        body: {
          body: "",
          mood: null,
          nothing_happened: true,
          visibility: "private",
          ...(courseDay ? { course_day: courseDay } : { practice_ids: [id] }),
          stage_order: stage ? Number(stage) : null,
          duration_seconds: Math.round(banked.current || elapsed),
        },
      });
      setGrowth(res.growth);
      setLogId(res.log?.log_id ?? null);
      setCourse(res.course ?? null);
      setPhase("saved");
      track("day_counted", { from: "session", practice_id: id });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e) {
      setSaveErr(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const addNote = async () => {
    if (!logId || noteState === "saving") return;
    setNoteState("saving");
    setSaveErr(null);
    try {
      await apiFetch(`/logs/${logId}`, { method: "PATCH", body: { body: body.trim(), mood } });
      setNoteState("saved");
    } catch (e) {
      setSaveErr(errorMessage(e));
      setNoteState("idle");
    }
  };

  // The reason they gave on the first day, shown back on the days that
  // matter, so the practice stays tied to why they began.
  const intention = (user?.intention || "").trim();
  const showIntention =
    !!intention && intention !== "To practise a little, every day." && !!growth && [1, 7, 30, 100, 365].includes(growth.days);

  const top = (
    <View style={[styles.topbar, { paddingTop: insets.top + spacing.sm }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => goBack(router)} hitSlop={12} testID="session-close">
        <CaretLeft size={22} color={colors.onSurface} weight="bold" />
      </Pressable>
      <Txt variant="label" numberOfLines={1} style={{ flex: 1, textAlign: "center", marginHorizontal: spacing.md }}>
        {p?.title ?? ""}
      </Txt>
      <View style={{ width: 22 }} />
    </View>
  );

  if (!p) {
    return (
      <View style={styles.container}>
        {top}
        {loadErr ? <ErrorState message={loadErr} onRetry={load} /> : <Loading />}
      </View>
    );
  }

  if (p.teacher_only) {
    return (
      <View style={styles.container}>
        {top}
        <View style={{ padding: spacing.xl }} testID="session-teacher-only">
          <Txt variant="title">This one belongs with a teacher</Txt>
          <Txt variant="body" style={{ marginTop: spacing.md }}>{p.safety_note}</Txt>
          <Button label="Read about it" onPress={() => router.replace(`/practice/${p.practice_id}`)} style={{ marginTop: spacing.xl }} />
        </View>
      </View>
    );
  }

  if (phase === "saved" || (phase === "finish" && user)) {
    const counted = phase === "saved";
    return (
      <View style={styles.container}>
        <Landscape scene={scene} veil={0.5} />
        {top}
        <KeyboardAwareScrollView
          contentContainerStyle={{ padding: spacing.xl, paddingBottom: insets.bottom + spacing.xxl }}
          bottomOffset={24}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ alignItems: "center", marginTop: spacing.lg }} testID={counted ? "session-saved" : "session-counting"}>
            <Txt style={styles.glyph}>{growth?.glyph ?? "芽"}</Txt>
            <Txt variant="title" center style={{ marginTop: spacing.md }}>
              {!counted
                ? saving
                  ? "Counting today…"
                  : "Finished."
                : growth
                  ? `${growth.days} ${growth.days === 1 ? "day" : "days"} of practice`
                  : "Today is counted"}
            </Txt>
            <Txt variant="bodySm" center color={colors.muted} style={{ marginTop: spacing.xs }}>
              {clock(banked.current || elapsed)} of practice{counted ? ", counted." : "."}
            </Txt>
            {counted && growth ? (
              <Txt variant="bodySm" center color={colors.muted} style={{ marginTop: spacing.sm, maxWidth: 300 }}>
                {growth.line}
              </Txt>
            ) : null}
            {counted ? (
              <Txt variant="bodySm" center color={colors.onSurfaceSecondary} style={{ marginTop: spacing.lg, maxWidth: 320 }}>
                {growth && growth.days === 1
                  ? "Every practitioner in the old stories began with a first day like this one. Yours is planted."
                  : "The old practitioners kept at this for decades, a few minutes at a time. You did today’s."}
              </Txt>
            ) : null}
            {counted && showIntention ? (
              <View style={styles.intention} testID="session-intention">
                <Txt variant="caption" color={colors.brandSecondary}>WHY YOU BEGAN</Txt>
                <Txt variant="body" style={{ marginTop: spacing.xs, fontStyle: "italic" }}>“{intention}”</Txt>
              </View>
            ) : null}
          </View>

          {saveErr && !counted ? (
            <View style={{ marginTop: spacing.lg }}>
              <Txt variant="bodySm" color={colors.error} center>{saveErr}</Txt>
              <Button label="Count today" onPress={save} loading={saving} style={{ marginTop: spacing.md }} testID="session-save" />
            </View>
          ) : null}

          {/* The reason to come back: what tomorrow is. */}
          {counted && course && (course.done_today || course.finished) ? <CourseTomorrow course={course} /> : null}

          {counted && growth?.days === 1 ? <ReminderOffer /> : null}

          {counted ? (
            <View style={{ marginTop: spacing.xl }}>
              {noteState === "saved" ? (
                <Txt variant="bodySm" center color={colors.muted} testID="session-note-saved">
                  Added to your journal.
                </Txt>
              ) : (
                <>
                  <Txt variant="caption" style={{ marginBottom: spacing.sm }}>HOW WAS IT? (OPTIONAL)</Txt>
                  <View style={styles.moods}>
                    {MOODS.map((m) => (
                      <Chip
                        key={m.key}
                        label={m.label}
                        active={mood === m.key}
                        onPress={() => setMood(mood === m.key ? null : m.key)}
                        testID={`session-mood-${m.key}`}
                      />
                    ))}
                  </View>
                  <TextInput
                    value={body}
                    onChangeText={setBody}
                    placeholder="A line about it, if you like. Nothing noticed is a fine answer."
                    placeholderTextColor={colors.muted}
                    multiline
                    maxLength={5000}
                    style={styles.input}
                    testID="session-note"
                  />
                  {saveErr ? (
                    <Txt variant="bodySm" color={colors.error} style={{ marginTop: spacing.sm }}>{saveErr}</Txt>
                  ) : null}
                  {body.trim() || mood ? (
                    <Button
                      label="Add to my journal"
                      variant="ghost"
                      onPress={addNote}
                      loading={noteState === "saving"}
                      style={{ marginTop: spacing.md }}
                      testID="session-add-note"
                    />
                  ) : null}
                </>
              )}
              <Button
                label="Back to Today"
                onPress={async () => {
                  if (noteState === "idle" && (body.trim() || mood)) await addNote();
                  router.replace("/(tabs)/today");
                }}
                style={{ marginTop: spacing.xl }}
                testID="session-done"
              />
              <Button
                label="Invite someone to practise too"
                variant="ghost"
                onPress={shareApp}
                style={{ marginTop: spacing.md }}
                testID="session-share"
              />
            </View>
          ) : null}
        </KeyboardAwareScrollView>
      </View>
    );
  }

  if (phase === "finish") {
    // A visitor without an account. This is the moment they decide whether
    // to come back, so it says what just happened and what an account adds.
    return (
      <View style={styles.container}>
        <Landscape scene={scene} veil={0.5} />
        {top}
        <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: insets.bottom + spacing.xxl, alignItems: "center" }}>
          <Txt style={[styles.glyph, { marginTop: spacing.lg }]}>種</Txt>
          <Txt variant="title" center style={{ marginTop: spacing.md }}>
            That was your first practice.
          </Txt>
          <Txt variant="bodySm" center color={colors.muted} style={{ marginTop: spacing.xs }}>
            {clock(banked.current || elapsed)} of practice.
          </Txt>
          <Txt variant="bodySm" center color={colors.onSurfaceSecondary} style={{ marginTop: spacing.lg, maxWidth: 320 }}>
            Daoists kept small practices like this for thirty years and more, a few minutes at a time, in the hope of a longer and clearer life. Every one of them began with a first day.
          </Txt>
          <Button
            label="Keep this day: create a free account"
            onPress={() => router.replace("/auth?mode=register")}
            style={{ marginTop: spacing.xl, alignSelf: "stretch" }}
            testID="session-guest-register"
          />
          <Txt variant="caption" center style={{ marginTop: spacing.md, maxWidth: 320 }}>
            Sign up today and this counts as your first day. Tomorrow the app picks a practice for the hour you are in.
          </Txt>
          <Button
            label="Back"
            variant="ghost"
            onPress={() => router.replace("/welcome")}
            style={{ marginTop: spacing.lg, alignSelf: "stretch" }}
            testID="session-guest-back"
          />
        </ScrollView>
      </View>
    );
  }

  const progress = Math.min(1, elapsed / total);
  const figure = p.figures?.[step] ?? { practice_id: p.practice_id, step };
  const move = moveFor(figure.practice_id, figure.step);
  const detail = p.step_details?.[step];

  return (
    <View style={styles.container}>
      <Landscape scene={scene} veil={0.55} />
      {top}
      <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={styles.body}>
        {move ? (
          <MoveFigure
            move={move}
            playing={phase !== "paused"}
            restartKey={`${step}-${phase === "ready" ? "preview" : "live"}`}
            showCue={!SAYS_HOW_TO_BREATHE.test(steps[step])}
            size={height < 720 || (phase === "ready" && p.notice) ? 120 : 230}
            label={`A figure showing step ${step + 1}`}
          />
        ) : null}
        {phase === "ready" && p.notice ? (
          <View style={{ alignItems: "center", marginTop: spacing.md, marginBottom: spacing.sm, maxWidth: 320 }} testID="session-notice">
            <Txt variant="caption" color={colors.brandSecondary}>{`WEEK ${p.week} · DAY ${p.day}`}</Txt>
            <Txt variant="bodySm" center style={{ marginTop: spacing.xs }}>{p.notice}</Txt>
            {/* Above the first step, so a caution is never below the fold. */}
            {p.safety_note ? (
              <Txt variant="caption" center color={colors.onSurface} style={{ marginTop: spacing.sm, lineHeight: 16 }} testID="session-safety">
                {p.safety_note}
              </Txt>
            ) : null}
          </View>
        ) : null}
        <Txt variant="caption" color={colors.brandSecondary} center style={move ? { marginTop: spacing.md } : undefined}>
          STEP {step + 1} OF {steps.length}
        </Txt>
        <Txt variant="title" center style={styles.step} testID="session-step">
          {steps[step]}
        </Txt>
        {detail ? (
          <View style={{ alignSelf: "stretch", alignItems: "center", marginTop: spacing.md }}>
            <Chip label={showHow ? "Hide how" : "How to do it"} active={showHow} onPress={() => setShowHow(!showHow)} testID="session-how" />
            {showHow ? (
              <View style={{ alignSelf: "stretch", marginTop: spacing.md, maxWidth: 480, width: "100%" }}>
                <StepDetailCard detail={detail} stills={stillsFor(p.practice_id, step)} />
              </View>
            ) : null}
          </View>
        ) : null}
        {phase === "ready" && p.safety_note && !p.notice ? (
          <Txt variant="bodySm" center color={colors.onSurface} style={{ marginTop: spacing.lg, maxWidth: 320 }}>
            {p.safety_note}
          </Txt>
        ) : null}
        {phase === "ready" && p.safety ? (
          <View onLayout={(e) => (safetyY.current = e.nativeEvent.layout.y)} style={{ alignSelf: "stretch", alignItems: "center", marginTop: spacing.md }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: showSafety }} onPress={toggleSafety} hitSlop={10} testID="session-safety-toggle">
              <Txt variant="bodySm" color={colors.brandPrimary}>{showSafety ? "Hide" : "Who should skip this, and when to stop"}</Txt>
            </Pressable>
            {showSafety ? (
              <View style={{ alignSelf: "stretch", maxWidth: 480, width: "100%" }}>
                <SafetyDetails safety={p.safety} showSources={false} />
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.xl }]}>
        <Txt style={styles.clock} testID="session-clock">{clock(remaining)}</Txt>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.max(1, progress * 100)}%` }]} />
        </View>

        {phase === "ready" ? (
          <>
            <View style={styles.options}>
              {canShorten ? (
                <>
                  <Chip label={`${Math.round(shortSeconds / 60)} min`} active={short} onPress={() => setShort(true)} testID="session-short" />
                  <Chip label={`Full ${p.time_min} min`} active={!short} onPress={() => setShort(false)} testID="session-full" />
                </>
              ) : null}
              <Chip
                label={voice ? "Voice on" : "Voice off"}
                active={voice}
                onPress={() => {
                  if (voice) Speech.stop();
                  setVoice(!voice);
                }}
                testID="session-voice"
              />
              <Chip
                label={sound.enabled ? "Stream sound on" : "Stream sound off"}
                active={sound.enabled}
                onPress={sound.toggle}
                testID="session-sound"
              />
            </View>
            <Button label="Begin" onPress={start} style={{ marginTop: spacing.lg }} testID="session-begin" />
          </>
        ) : (
          <View style={styles.controls}>
            <Pressable
              onPress={phase === "running" ? pause : start}
              style={styles.round}
              accessibilityLabel={phase === "running" ? "Pause" : "Resume"}
              testID="session-toggle"
            >
              {phase === "running" ? (
                <Pause size={26} color={colors.onBrandPrimary} weight="fill" />
              ) : (
                <Play size={26} color={colors.onBrandPrimary} weight="fill" />
              )}
            </Pressable>
            <Pressable onPress={next} style={styles.roundGhost} accessibilityLabel="Next step" testID="session-next">
              <SkipForward size={22} color={colors.onSurface} />
            </Pressable>
          </View>
        )}
        {phase !== "ready" ? (
          <Pressable
            onPress={sound.toggle}
            style={{ marginTop: spacing.md, alignSelf: "center" }}
            hitSlop={8}
            accessibilityRole="button"
            testID="session-sound-running"
          >
            <Txt variant="caption" color={colors.muted}>{sound.enabled ? "Sound on · tap to mute" : "Sound off · tap to play"}</Txt>
          </Pressable>
        ) : null}
        {phase !== "ready" ? (
          <Pressable onPress={finishEarly} style={{ marginTop: spacing.lg }} testID="session-finish-early">
            <Txt variant="bodySm" color={colors.muted} center>
              Finish here. Shorter still counts.
            </Txt>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  options: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: spacing.sm, marginTop: spacing.xl },
  topbar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
  },
  body: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.xl, paddingVertical: spacing.md },
  step: { marginTop: spacing.md, fontSize: 24, lineHeight: 34, maxWidth: 420 },
  // A soft paper wash behind the timer and controls, so the foreground pine
  // of the landscape never sits on top of the clock.
  footer: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, alignItems: "stretch", backgroundColor: "rgba(247,245,240,0.85)" },
  clock: {
    fontFamily: fonts.display,
    fontSize: 56,
    lineHeight: 64,
    color: colors.onSurface,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  track: { height: 3, backgroundColor: colors.divider, borderRadius: 2, overflow: "hidden", marginTop: spacing.md },
  fill: { height: 3, backgroundColor: colors.brandSecondary },
  controls: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: spacing.xl, marginTop: spacing.xl },
  round: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  roundGhost: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  glyph: { fontFamily: fonts.display, fontSize: 72, lineHeight: 84, color: colors.onSurface },
  moods: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  intention: {
    alignSelf: "stretch",
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
  },
  input: {
    marginTop: spacing.lg,
    minHeight: 110,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    backgroundColor: colors.surfaceSecondary,
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 24,
    color: colors.onSurface,
    textAlignVertical: "top",
  },
});
