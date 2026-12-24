// Everything waiting for the safety check, whole, so a decision never needs a
// second screen. Oldest first.
import { StyleSheet, View } from "react-native";

import { Button, Txt } from "@/src/components/ui";
import { apiFetch, errorMessage } from "@/src/api/client";
import { notify } from "@/src/utils/feedback";
import { colors, radius, spacing } from "@/src/theme";
import { ReviewPanel } from "./ReviewPanel";
import { horizonLabel } from "./types";

type Flag = { key: string; serious: boolean; label: string; words: string[] };
export type Queue = {
  lineages: {
    lineage_id: string;
    revision: number;
    title: string;
    chinese: string;
    summary: string;
    method: string;
    avoid_if?: string;
    cautions: string;
    origin?: string;
    horizon_days: number;
    daily_minutes: number;
    author_name: string | null;
    is_mine: boolean;
    parent_title: string | null;
    declared: string[];
    flags: Flag[];
  }[];
  notes: {
    note_id: string;
    kind: string;
    body: string;
    author_name: string | null;
    lineage_title: string | null;
    flags: Flag[];
  }[];
};

export function ReviewQueue({ queue, onDone }: { queue: Queue; onDone: () => void }) {
  const decideNote = async (id: string, decision: "approved" | "declined") => {
    try {
      await apiFetch(`/admin/review/notes/${id}`, { method: "POST", body: { decision } });
    } catch (e) {
      notify("Could not save", errorMessage(e));
    }
    onDone();
  };

  return (
    <>
      {queue.lineages.length ? (
        <View style={styles.guide} testID="review-guide">
          <Txt variant="label">Approve only if all four are true</Txt>
          <Txt variant="bodySm" style={{ marginTop: spacing.xs }}>
            1. A stranger could do this alone at home and not get hurt.{"\n"}
            2. It says who should skip it and when to stop.{"\n"}
            3. No breath holding, fasting, swallowing things, or stopping medicine.{"\n"}
            4. It doesn&apos;t promise a cure or a longer life.
          </Txt>
          <Txt variant="bodySm" style={{ marginTop: spacing.sm }}>Not sure? Ask for changes. Nobody else sees it meanwhile.</Txt>
        </View>
      ) : null}
      {queue.lineages.map((l) => (
        <View key={l.lineage_id} style={styles.card} testID={`review-${l.lineage_id}`}>
          <Txt variant="caption" color={colors.brandPrimary}>
            PRACTICE · {horizonLabel(l.horizon_days).toUpperCase()} · {l.daily_minutes} MIN A DAY
            {l.revision > 1 ? " · SENT AGAIN" : ""}
          </Txt>
          <Txt variant="title" style={{ fontSize: 20, marginTop: spacing.xs }}>{l.title} {l.chinese}</Txt>
          <Txt variant="caption" style={{ marginTop: 2 }}>
            BY {l.is_mine ? "YOU" : (l.author_name ?? "a member").toUpperCase()}
            {l.parent_title ? ` · BRANCH OF ${l.parent_title.toUpperCase()}` : ""}
          </Txt>
          <Flags flags={l.flags} />
          {l.declared.length ? <Part title="The author says it involves" text={l.declared.join(". ") + "."} /> : null}
          <Part title="Summary" text={l.summary} />
          <Part title="The method" text={l.method} />
          <Part title="Who should skip it" text={l.avoid_if || "Not answered. Ask for this."} />
          <Part title="When to stop" text={l.cautions || "Not answered. Ask for this."} />
          {l.origin ? <Part title="Where it comes from" text={l.origin} /> : null}
          <ReviewPanel
            lineageId={l.lineage_id}
            revision={l.revision}
            serious={l.flags.filter((f) => f.serious).map((f) => f.label)}
            onDone={onDone}
          />
        </View>
      ))}
      {queue.notes.map((n) => (
        <View key={n.note_id} style={styles.card} testID={`review-${n.note_id}`}>
          <Txt variant="caption" color={colors.brandPrimary}>FIELD NOTE · {n.kind.toUpperCase()}</Txt>
          <Txt variant="caption" style={{ marginTop: 2 }}>
            BY {(n.author_name ?? "a member").toUpperCase()}{n.lineage_title ? ` · ON ${n.lineage_title.toUpperCase()}` : ""}
          </Txt>
          <Flags flags={n.flags} />
          <Txt variant="body" style={{ marginTop: spacing.sm }}>{n.body}</Txt>
          <View style={styles.row}>
            <Button label="Show it" small onPress={() => decideNote(n.note_id, "approved")} />
            <Button label="Keep it private" small variant="ghost" onPress={() => decideNote(n.note_id, "declined")} />
          </View>
        </View>
      ))}
    </>
  );
}

function Flags({ flags }: { flags: Flag[] }) {
  if (!flags.length) {
    return <Txt variant="caption" style={{ marginTop: spacing.sm }}>No warning words found. Please still read it.</Txt>;
  }
  return (
    <View style={{ marginTop: spacing.sm, gap: 4 }}>
      {flags.map((f) => (
        <Txt key={f.key} variant="bodySm" color={f.serious ? colors.error : colors.warning}>
          {f.serious ? "Look closely" : "Check"}: {f.label.toLowerCase()} (“{f.words.join("”, “")}”)
        </Txt>
      ))}
    </View>
  );
}

function Part({ title, text }: { title: string; text: string }) {
  return (
    <View style={{ marginTop: spacing.md }}>
      <Txt variant="caption">{title.toUpperCase()}</Txt>
      <Txt variant="bodySm" color={colors.onSurface} style={{ marginTop: 2 }}>{text}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  guide: { padding: spacing.lg, borderRadius: radius.md, backgroundColor: "#F0E6D0" },
  card: { padding: spacing.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.md },
});
