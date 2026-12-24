import { useEffect, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "@/src/components/icons";

import { Button, Chip, Txt } from "@/src/components/ui";
import { apiFetch, errorMessage } from "@/src/api/client";
import { colors, fonts, radius, spacing } from "@/src/theme";
import { RISKS, type Lineage, type LineageDetail } from "@/src/lineages/types";
import { goBack } from "@/src/utils/navigation";

const HORIZONS = [
  { days: 40, label: "40 days" },
  { days: 100, label: "100 days" },
  { days: 180, label: "6 months" },
  { days: 365, label: "1 year" },
  { days: 1095, label: "3 years" },
  { days: 3285, label: "9 years" },
];
const MINUTES = [5, 10, 15, 20, 30, 45, 60];

export default function NewLineage() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { parent, edit } = useLocalSearchParams<{ parent?: string; edit?: string }>();
  const source = edit || parent;
  const [parentTitle, setParentTitle] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [chinese, setChinese] = useState("");
  const [summary, setSummary] = useState("");
  const [method, setMethod] = useState("");
  const [avoidIf, setAvoidIf] = useState("");
  const [cautions, setCautions] = useState("");
  const [origin, setOrigin] = useState("");
  // null until answered: "none of these" has to be said, not assumed.
  const [risks, setRisks] = useState<string[] | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [horizon, setHorizon] = useState(100);
  const [minutes, setMinutes] = useState(15);
  const [basedOn, setBasedOn] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // A branch starts from its parent's text, so the change is what gets written.
  // Editing starts from what was sent.
  useEffect(() => {
    if (!source) return;
    apiFetch<LineageDetail>(`/lineages/${source}`)
      .then(({ lineage }) => {
        if (edit) {
          setTitle(lineage.title);
          setOrigin(lineage.origin);
          setRisks(lineage.declared_risks ?? null);
          setReviewNote(lineage.review_status === "changes" ? lineage.review_note ?? "" : "");
        } else {
          setParentTitle(lineage.title);
          setTitle(`${lineage.title} (branch)`);
        }
        setAvoidIf(lineage.avoid_if);
        setChinese(lineage.chinese);
        setSummary(lineage.summary);
        setMethod(lineage.method);
        setCautions(lineage.cautions);
        setHorizon(lineage.horizon_days);
        setMinutes(lineage.daily_minutes);
        setBasedOn(lineage.based_on_practice_id);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [source, edit]);

  const submit = async () => {
    setError(null);
    if (title.trim().length < 3) return setError("Give it a title (3+ characters).");
    if (summary.trim().length < 10) return setError("Write a short summary (10+ characters).");
    if (method.trim().length < 10) return setError("Describe the method so others can follow it.");
    if (avoidIf.trim().length < 10) return setError("Say who should skip it, or ask a doctor first.");
    if (cautions.trim().length < 10) return setError("Say when someone should stop.");
    if (risks === null) return setError("Answer the last question. \"None of these\" is an answer.");
    setBusy(true);
    try {
      const res = await apiFetch<{ lineage: Lineage }>(edit ? `/lineages/${edit}` : "/lineages", {
        method: edit ? "PUT" : "POST",
        body: {
          title: title.trim(),
          chinese: chinese.trim(),
          summary: summary.trim(),
          method: method.trim(),
          avoid_if: avoidIf.trim(),
          cautions: cautions.trim(),
          origin: origin.trim(),
          declared_risks: risks,
          horizon_days: horizon,
          daily_minutes: minutes,
          based_on_practice_id: basedOn,
          parent_id: parent || null,
        },
      });
      // Editing came from the lineage page, which is still underneath.
      if (edit) goBack(router);
      else router.replace(`/lineage/${res.lineage.lineage_id}`);
    } catch (e: any) {
      if (e?.status === 402) {
        router.push("/paywall");
        return;
      }
      setError(e?.message ?? "Could not save this lineage.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => goBack(router)} hitSlop={10} testID="lineage-new-close">
          <X size={24} color={colors.onSurfaceSecondary} />
        </Pressable>
        <Txt variant="label">{edit ? "Edit your lineage" : parent ? "New branch" : "Record a lineage"}</Txt>
        <View style={{ width: 24 }} />
      </View>
      <KeyboardAwareScrollView
        contentContainerStyle={{ padding: spacing.xl, paddingBottom: insets.bottom + spacing.xxl }}
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
      >
        {parentTitle ? (
          <Txt variant="bodySm" style={{ marginBottom: spacing.lg }}>
            Branching from {parentTitle}. Change what you do differently and say why in the summary.
          </Txt>
        ) : (
          <Txt variant="bodySm" style={{ marginBottom: spacing.lg }}>
            Write a practice down so others can carry it with you. Be plain about what you do and honest about what
            is unknown.
          </Txt>
        )}
        <View style={styles.check} testID="lineage-check-notice">
          {reviewNote ? (
            <>
              <Txt variant="label">What was asked for</Txt>
              <Txt variant="body" style={{ marginTop: spacing.xs }}>“{reviewNote}”</Txt>
            </>
          ) : (
            <>
              <Txt variant="label">Checked before it is shared</Txt>
              <Txt variant="bodySm" style={{ marginTop: spacing.xs }}>
                A person reads it for safety first. Until then only you can see it, and you can practise it meanwhile.
              </Txt>
            </>
          )}
        </View>

        <Label text="Title" />
        <TextInput value={title} onChangeText={setTitle} maxLength={80} style={styles.input} placeholder="e.g. Standing at dawn" placeholderTextColor={colors.muted} testID="lineage-title" />
        <Label text="Chinese name (optional)" />
        <TextInput value={chinese} onChangeText={setChinese} maxLength={20} style={styles.input} placeholder="e.g. 站桩" placeholderTextColor={colors.muted} />
        <Label text="Summary" />
        <TextInput value={summary} onChangeText={setSummary} maxLength={400} multiline style={[styles.input, styles.multi]} placeholder="One or two lines on what this is." placeholderTextColor={colors.muted} testID="lineage-summary" />
        <Label text="The method" />
        <TextInput value={method} onChangeText={setMethod} maxLength={4000} multiline style={[styles.input, styles.multi, { minHeight: 140 }]} placeholder="What to do each day, and how it changes over time." placeholderTextColor={colors.muted} testID="lineage-method" />
        <Label text="Who should skip it, or ask a doctor first?" />
        <TextInput value={avoidIf} onChangeText={setAvoidIf} maxLength={1000} multiline style={[styles.input, styles.multi]} placeholder="e.g. Anyone pregnant, or with a bad back or high blood pressure." placeholderTextColor={colors.muted} testID="lineage-avoid" />
        <Label text="When should someone stop?" />
        <TextInput value={cautions} onChangeText={setCautions} maxLength={1000} multiline style={[styles.input, styles.multi]} placeholder="e.g. If you feel dizzy, or your knees hurt." placeholderTextColor={colors.muted} testID="lineage-cautions-input" />
        <Label text="Where it comes from (optional)" />
        <TextInput value={origin} onChangeText={setOrigin} maxLength={400} multiline style={[styles.input, { minHeight: 56 }]} placeholder="A teacher, a book, or your own trying, and how long you have done it." placeholderTextColor={colors.muted} />

        <Label text="How long it runs" />
        <View style={styles.chips}>
          {HORIZONS.map((h) => (
            <Chip key={h.days} label={h.label} active={horizon === h.days} onPress={() => setHorizon(h.days)} testID={`horizon-${h.days}`} />
          ))}
        </View>
        <Label text="Minutes a day" />
        <View style={styles.chips}>
          {MINUTES.map((m) => (
            <Chip key={m} label={`${m}`} active={minutes === m} onPress={() => setMinutes(m)} />
          ))}
        </View>

        <Label text="Does it involve any of these?" />
        <View style={styles.chips}>
          {RISKS.map((r) => (
            <Chip
              key={r.key}
              label={r.label}
              active={!!risks?.includes(r.key)}
              onPress={() => setRisks(risks?.includes(r.key) ? risks.filter((k) => k !== r.key) : [...(risks ?? []), r.key])}
              testID={`risk-${r.key}`}
            />
          ))}
          <Chip label="None of these" active={risks?.length === 0} onPress={() => setRisks([])} testID="risk-none" />
        </View>

        {error ? <Txt variant="bodySm" color={colors.error} style={{ marginTop: spacing.lg }}>{error}</Txt> : null}
        <Button label={edit ? "Send again" : "Send for a safety check"} onPress={submit} loading={busy} style={{ marginTop: spacing.xl }} testID="lineage-save" />
      </KeyboardAwareScrollView>
    </View>
  );
}

function Label({ text }: { text: string }) {
  return <Txt variant="caption" style={{ marginTop: spacing.lg, marginBottom: spacing.xs }}>{text.toUpperCase()}</Txt>;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  input: {
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.onSurface,
  },
  multi: { minHeight: 80, textAlignVertical: "top" },
  check: { padding: spacing.lg, borderRadius: radius.md, backgroundColor: "#F0E6D0" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
});
