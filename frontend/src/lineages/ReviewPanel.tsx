// The moderator's side of the safety check: three answers, and a note the
// author will read. Used in the queue and on an approved lineage's own page.
import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";

import { Button, Txt } from "@/src/components/ui";
import { apiFetch, errorMessage } from "@/src/api/client";
import { confirmAction } from "@/src/utils/feedback";
import { colors, fonts, radius, spacing } from "@/src/theme";

type Decision = "approved" | "changes" | "declined";

export function ReviewPanel({
  lineageId,
  revision,
  serious = [],
  approved = false,
  onDone,
}: {
  lineageId: string;
  revision: number;
  /** Labels of the serious flags, repeated before an approval goes through. */
  serious?: string[];
  /** Already open to everyone: the only thing left is to take it down. */
  approved?: boolean;
  onDone: () => void;
}) {
  const [asking, setAsking] = useState<"changes" | "declined" | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (decision: Decision) => {
    if (busy) return;
    if (decision === "approved" && serious.length) {
      const ok = await confirmAction(
        "Approve it anyway?",
        `This one was marked for: ${serious.join(", ").toLowerCase()}. Approve only if you have read those parts and they are harmless.`,
        "Approve"
      );
      if (!ok) return;
    }
    if (decision !== "approved" && note.trim().length < 5) return setError("Write a line for the author.");
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/admin/review/lineages/${lineageId}`, { method: "POST", body: { decision, note: note.trim(), revision } });
      onDone();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ marginTop: spacing.md }}>
      {asking ? (
        <>
          <Txt variant="caption">
            {asking === "changes" ? "WHAT SHOULD THEY CHANGE?" : "WHY CAN'T THIS BE SHARED?"} THE AUTHOR READS THIS.
          </Txt>
          <TextInput
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={1000}
            autoFocus
            style={styles.input}
            placeholder={asking === "changes" ? "e.g. Please take out the breath holding, and say who should skip it." : "e.g. Long fasting can hurt people, so it can't be shared here."}
            placeholderTextColor={colors.muted}
            testID="review-note-input"
          />
          <View style={styles.row}>
            <Button label={approved ? "Take it down" : "Send"} small onPress={() => send(asking)} loading={busy} testID="review-send" />
            <Button label="Back" small variant="ghost" onPress={() => { setAsking(null); setError(null); }} />
          </View>
        </>
      ) : approved ? (
        <Button label="Take down for a safety check" small variant="ghost" onPress={() => setAsking("changes")} style={{ alignSelf: "flex-start" }} testID="review-take-down" />
      ) : (
        <View style={styles.row}>
          <Button label="Approve" small onPress={() => send("approved")} loading={busy} testID="review-approve" />
          <Button label="Ask for changes" small variant="secondary" onPress={() => setAsking("changes")} testID="review-changes" />
          <Button label="Decline" small variant="ghost" onPress={() => setAsking("declined")} testID="review-decline" />
        </View>
      )}
      {error ? <Txt variant="bodySm" color={colors.error} style={{ marginTop: spacing.sm }}>{error}</Txt> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    minHeight: 80,
    textAlignVertical: "top",
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.onSurface,
    marginVertical: spacing.sm,
  },
});
