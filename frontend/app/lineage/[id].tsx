import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CaretLeft, GitBranch, Trash, Warning } from "@/src/components/icons";

import { Avatar, Button, Chip, Divider, ErrorState, Loading, Txt } from "@/src/components/ui";
import { apiFetch, errorMessage } from "@/src/api/client";
import { MoreMenu } from "@/src/safety/MoreMenu";
import { confirmAction, notify } from "@/src/utils/feedback";
import { goBack } from "@/src/utils/navigation";
import { useAuth } from "@/src/context/AuthContext";
import { colors, fonts, radius, spacing } from "@/src/theme";
import { LineageCard } from "@/src/lineages/LineageCard";
import { ReviewPanel } from "@/src/lineages/ReviewPanel";
import { ReviewStatus } from "@/src/lineages/ReviewStatus";
import { LineagePreview } from "@/src/lineages/LineagePreview";
import { shareLineage } from "@/src/utils/share";
import { track } from "@/src/analytics/track";
import { horizonLabel, NOTE_KINDS, type LineageDetail, type LineageNote } from "@/src/lineages/types";
import { plural, shortDate } from "@/src/utils/format";

export default function LineageRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  // Someone opening an invitation without an account sees a preview.
  return user ? <LineageScreen /> : <LineagePreview id={id} />;
}

function LineageScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const [data, setData] = useState<LineageDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [noteBody, setNoteBody] = useState("");
  const [noteKind, setNoteKind] = useState<LineageNote["kind"]>("observation");

  const load = useCallback(async () => {
    try {
      setError(null);
      setData(await apiFetch<LineageDetail>(`/lineages/${id}`));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [id]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const act = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      await load();
    } catch (e) {
      notify("Something went wrong", errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const join = () =>
    act(async () => {
      await apiFetch(`/lineages/${id}/join`, { method: "POST" });
      track("lineage_joined", { lineage_id: id });
    });
  const checkin = () => act(() => apiFetch(`/lineages/${id}/checkin`, { method: "POST" }));
  const leave = async () => {
    const ok = await confirmAction(
      "Set this lineage down?",
      "Your logged days for it will be cleared. Your notes stay.",
      "Set down",
      true
    );
    if (ok) act(() => apiFetch(`/lineages/${id}/join`, { method: "DELETE" }));
  };
  const remove = async () => {
    const ok = await confirmAction("Delete this lineage?", "Everyone carrying it will lose it. Branches stay.", "Delete", true);
    if (!ok) return;
    try {
      await apiFetch(`/lineages/${id}`, { method: "DELETE" });
      goBack(router);
    } catch (e) {
      notify("Could not delete", errorMessage(e));
    }
  };

  const addNote = () => {
    const body = noteBody.trim();
    if (body.length < 2) return;
    act(async () => {
      await apiFetch(`/lineages/${id}/notes`, { method: "POST", body: { body, kind: noteKind } });
      setNoteBody("");
    });
  };

  const deleteNote = (noteId: string) => act(() => apiFetch(`/lineage-notes/${noteId}`, { method: "DELETE" }));

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (!data) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <BackBar onBack={() => goBack(router)} />
        {error ? <ErrorState message={error} onRetry={load} /> : <Loading />}
      </View>
    );
  }

  const { lineage: l, notes, branches, carriers } = data;
  const p = l.my_progress;
  const open = l.review_status === "approved";
  // The latest word from whoever recorded it sits above the method, the way
  // a teacher's correction would.
  const teacherNote = notes.find((n) => n.from_author && (n.review_status ?? "approved") === "approved");

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <BackBar
        onBack={() => goBack(router)}
        right={
          !l.is_author && l.author.user_id !== ARCHIVE_ID ? (
            <MoreMenu
              kind="lineage"
              targetId={l.lineage_id}
              authorId={l.author.user_id}
              authorName={l.author.display_name}
              onBlocked={() => goBack(router)}
            />
          ) : null
        }
      />
      <ScrollView
        contentContainerStyle={{ padding: spacing.xl, paddingBottom: insets.bottom + spacing.xxl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brandPrimary} />}
        keyboardShouldPersistTaps="handled"
      >
        {l.chinese ? <Txt variant="displaySm" color={colors.brandSecondary}>{l.chinese}</Txt> : null}
        <Txt variant="display" style={{ fontSize: 32, lineHeight: 36 }}>{l.title}</Txt>
        <Txt variant="caption" color={colors.brandPrimary} style={{ marginTop: spacing.sm }}>
          {horizonLabel(l.horizon_days).toUpperCase()} · {l.daily_minutes} MIN A DAY · {l.practitioners} CARRYING
        </Txt>
        <Txt variant="caption" style={{ marginTop: spacing.xs }}>
          RECORDED BY {(l.author.display_name ?? "a practitioner").toUpperCase()}
        </Txt>
        {l.parent ? (
          <Pressable onPress={() => router.push(`/lineage/${l.parent!.lineage_id}`)} style={styles.parentLink}>
            <GitBranch size={14} color={colors.brandPrimary} />
            <Txt variant="bodySm" color={colors.brandPrimary} style={{ marginLeft: 6 }}>
              Branch of {l.parent.title}
            </Txt>
          </Pressable>
        ) : null}
        {l.practice ? (
          <Pressable onPress={() => router.push(`/practice/${l.practice!.practice_id}`)} style={styles.parentLink}>
            <Txt variant="bodySm" color={colors.brandPrimary}>From the library: {l.practice.title}</Txt>
          </Pressable>
        ) : null}

        <Txt variant="body" style={{ marginTop: spacing.lg }}>{l.summary}</Txt>

        <ReviewStatus lineage={l} onEdit={() => router.push({ pathname: "/lineage/new", params: { edit: l.lineage_id } })} />

        {/* My progress */}
        <View style={styles.progressBox}>
          {p ? (
            <>
              <Txt variant="label">Day {p.days_since_start} since you took this up</Txt>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${Math.max(2, p.percent)}%` }]} />
              </View>
              <Txt variant="caption">
                {p.days_practised} OF {plural(l.horizon_days, "DAY", "DAYS")} PRACTISED. MISSED DAYS COST NOTHING.
              </Txt>
              <Button
                label={p.checked_in_today ? "Logged for today" : "I practised today"}
                onPress={checkin}
                disabled={p.checked_in_today}
                loading={busy}
                style={{ marginTop: spacing.md }}
                testID="lineage-checkin"
              />
              {!l.is_author ? (
                <Pressable onPress={leave} style={{ alignItems: "center", marginTop: spacing.md }} testID="lineage-leave">
                  <Txt variant="bodySm" color={colors.muted}>Set this lineage down</Txt>
                </Pressable>
              ) : null}
            </>
          ) : (
            <>
              <Txt variant="bodySm">Take this up to log your days and see how far you have carried it.</Txt>
              <Button label="Take up this lineage" onPress={join} loading={busy} style={{ marginTop: spacing.md }} testID="lineage-join" />
            </>
          )}
        </View>

        {open ? <Button
          label={l.practitioners > 1 ? "Invite someone to carry it with you" : "Invite someone to carry it"}
          variant="secondary"
          small
          onPress={() => shareLineage(l.lineage_id, l.title, l.daily_minutes)}
          style={{ marginTop: spacing.lg }}
          testID="lineage-invite"
        /> : null}

        {teacherNote ? (
          <View style={styles.teacher} testID="lineage-teacher-note">
            <Txt variant="caption" color={colors.brandSecondary}>
              A WORD FROM {(teacherNote.author.display_name ?? "whoever recorded it").toUpperCase()}
              {teacherNote.day ? ` · DAY ${teacherNote.day}` : ""}
            </Txt>
            <Txt variant="body" style={{ marginTop: spacing.sm }}>{teacherNote.body}</Txt>
          </View>
        ) : null}

        <Section title="The method" />
        {l.author.user_id !== ARCHIVE_ID ? (
          <Txt variant="caption" style={{ marginBottom: spacing.sm }}>
            {open
              ? "Written by a member. We read it for obvious risks before sharing it, but no doctor or teacher has approved it. Go gently, and stop if anything feels wrong."
              : "Written by a member and not checked yet."}
          </Txt>
        ) : null}
        <Txt variant="body">{l.method}</Txt>

        {l.origin ? (
          <Txt variant="bodySm" style={{ marginTop: spacing.md }}>Where it comes from: {l.origin}</Txt>
        ) : null}

        {l.avoid_if || l.cautions ? (
          <View style={styles.caution} testID="lineage-cautions">
            <Warning size={18} color={colors.warning} />
            <View style={{ flex: 1, marginLeft: spacing.sm }}>
              {l.avoid_if ? (
                <>
                  <Txt variant="label">Who should skip it, or ask first</Txt>
                  <Txt variant="bodySm" color={colors.onSurface} style={{ marginBottom: spacing.md }}>{l.avoid_if}</Txt>
                </>
              ) : null}
              <Txt variant="label">When to stop</Txt>
              <Txt variant="bodySm" color={colors.onSurface}>{l.cautions || "Stop if anything hurts or feels wrong."}</Txt>
            </View>
          </View>
        ) : null}
        {user?.is_moderator && open && l.author.user_id !== ARCHIVE_ID ? (
          <ReviewPanel lineageId={l.lineage_id} revision={l.revision} approved onDone={load} />
        ) : null}

        {open ? <Button
          label="Start a branch from this"
          variant="ghost"
          small
          onPress={() => router.push({ pathname: "/lineage/new", params: { parent: l.lineage_id } })}
          style={{ marginTop: spacing.lg }}
          testID="lineage-branch"
        /> : null}

        {/* Field notes */}
        <Section title={`Field notes (${notes.length})`} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          {NOTE_KINDS.map((k) => (
            <Chip key={k.key} label={k.label} active={noteKind === k.key} onPress={() => setNoteKind(k.key)} testID={`note-kind-${k.key}`} />
          ))}
        </View>
        <TextInput
          value={noteBody}
          onChangeText={setNoteBody}
          placeholder="What did you notice? Nothing at all is worth recording too."
          placeholderTextColor={colors.muted}
          multiline
          maxLength={2000}
          style={styles.input}
          testID="lineage-note-input"
        />
        {noteKind === "adjustment" ? (
          <Txt variant="caption" style={{ marginBottom: spacing.md, lineHeight: 16 }}>
            An adjustment changes the practice, so it is checked before others see it.
          </Txt>
        ) : null}
        <Button label="Add note" small variant="secondary" onPress={addNote} disabled={noteBody.trim().length < 2} loading={busy} testID="lineage-note-submit" />

        {notes.map((n) => (
          <View key={n.note_id} style={styles.note}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <Avatar name={n.author.display_name} uri={n.author.picture} size={28} />
              <View style={{ flex: 1 }}>
                <Txt variant="label">{n.author.display_name ?? "A practitioner"}</Txt>
                <Txt variant="caption">
                  {n.from_author ? "RECORDED IT · " : ""}
                  {n.kind.toUpperCase()}
                  {n.day ? ` · DAY ${n.day}` : ""} · {shortDate(n.created_at)}
                </Txt>
              </View>
              {n.user_id === user?.user_id ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Delete note" onPress={() => deleteNote(n.note_id)} hitSlop={10}>
                  <Trash size={16} color={colors.muted} />
                </Pressable>
              ) : (
                <MoreMenu
                  kind="note"
                  targetId={n.note_id}
                  authorId={n.user_id}
                  authorName={n.author.display_name}
                  onBlocked={load}
                />
              )}
            </View>
            <Txt variant="body" style={{ marginTop: spacing.sm }}>{n.body}</Txt>
            {n.review_status === "pending" || n.review_status === "declined" ? (
              <Txt variant="caption" color={colors.warning} style={{ marginTop: spacing.xs }}>
                {n.review_status === "pending" ? "WAITING FOR A SAFETY CHECK · ONLY YOU CAN SEE IT" : "KEPT PRIVATE AFTER A SAFETY CHECK"}
              </Txt>
            ) : null}
          </View>
        ))}

        {branches.length > 0 ? (
          <>
            <Section title="Branches" />
            {branches.map((b) => <LineageCard key={b.lineage_id} lineage={b} />)}
          </>
        ) : null}

        {carriers.length > 0 ? (
          <>
            <Section title="Carrying it" />
            {carriers.map((c) => (
              <Pressable key={c.user_id} style={styles.carrier} onPress={() => router.push(`/user/${c.user_id}`)}>
                <Avatar name={c.display_name} uri={c.picture} size={32} />
                <Txt variant="label" style={{ flex: 1, marginLeft: spacing.md }}>{c.display_name ?? "A practitioner"}</Txt>
                <Txt variant="caption">{plural(c.days_practised, "DAY", "DAYS")}</Txt>
              </Pressable>
            ))}
          </>
        ) : null}

        {l.is_author ? (
          <Pressable onPress={remove} style={{ alignItems: "center", marginTop: spacing.xxl }} testID="lineage-delete">
            <Txt variant="bodySm" color={colors.error}>Delete this lineage</Txt>
          </Pressable>
        ) : null}

        <Txt variant="caption" center style={{ marginTop: spacing.xxl, lineHeight: 16 }}>
          Lineages are personal records, not medical advice or tested protocols.
        </Txt>
      </ScrollView>
    </View>
  );
}

const ARCHIVE_ID = "user_archive";

function BackBar({ onBack, right }: { onBack: () => void; right?: React.ReactNode }) {
  return (
    <View style={[styles.backBar, { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} hitSlop={12} testID="lineage-back">
        <CaretLeft size={24} color={colors.onSurface} />
      </Pressable>
      {right}
    </View>
  );
}

function Section({ title }: { title: string }) {
  return (
    <>
      <Divider style={{ marginVertical: spacing.xl }} />
      <Txt variant="title" style={{ marginBottom: spacing.md }}>{title}</Txt>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  backBar: { paddingHorizontal: spacing.xl, paddingVertical: spacing.sm },
  parentLink: { flexDirection: "row", alignItems: "center", marginTop: spacing.sm },
  progressBox: {
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceTertiary, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.brandPrimary },
  caution: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: "#F0E6D0",
  },
  input: {
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    minHeight: 90,
    textAlignVertical: "top",
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.onSurface,
    marginVertical: spacing.md,
  },
  note: { paddingVertical: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.divider },
  teacher: {
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderLeftWidth: 3,
    borderLeftColor: colors.brandSecondary,
    backgroundColor: colors.surfaceSecondary,
  },
  carrier: { flexDirection: "row", alignItems: "center", paddingVertical: spacing.sm },
});
