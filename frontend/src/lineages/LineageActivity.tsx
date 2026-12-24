// "In your lineages" on Today: who else practised and what they wrote. The
// reason to come back to a long practice is the people carrying it with you.
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { Txt } from "@/src/components/ui";
import { colors, radius, spacing } from "@/src/theme";
import type { LineageActivity as Activity } from "./types";

function whoPractised(a: Activity): string {
  if (a.carried_recently === 0) return "No one else has logged a day in the last 24 hours.";
  const named = a.recent_names.filter(Boolean);
  const rest = a.carried_recently - named.length;
  const names = named.length ? named.join(", ") + (rest > 0 ? ` and ${rest} more` : "") : `${a.carried_recently} people`;
  return `${names} practised it in the last day.`;
}

/** News that comes before who practised: a check to wait for, or a practice to stop. */
function notice(a: Activity): { text: string; next: string } | null {
  if (a.taken_down) {
    return { text: "Taken down for a safety check. Please stop practising it for now.", next: "" };
  }
  switch (a.review?.status) {
    case "pending":
      return { text: "Waiting for a safety check. Only you can see it so far.", next: "" };
    case "changes":
      return { text: `Changes asked for: “${a.review.note}”`, next: "EDIT IT AND SEND IT AGAIN" };
    case "declined":
      return { text: `Not accepted, so it stays private: “${a.review.note}”`, next: "" };
    case "approved":
      return { text: "Checked, and now open to everyone.", next: "INVITE SOMEONE TO CARRY IT" };
    default:
      return null;
  }
}

export function LineageActivity({ items }: { items: Activity[] }) {
  const router = useRouter();
  if (items.length === 0) return null;
  return (
    <View style={styles.wrap} testID="today-lineages">
      <Txt variant="caption" color={colors.muted}>IN YOUR LINEAGES</Txt>
      {items.slice(0, 3).map((a) => (
        <Pressable
          key={a.lineage_id}
          disabled={a.taken_down}
          onPress={() => router.push(`/lineage/${a.lineage_id}`)}
          style={styles.row}
          testID={`today-lineage-${a.lineage_id}`}
        >
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: spacing.sm }}>
            {a.chinese ? <Txt variant="label" color={colors.brandSecondary}>{a.chinese}</Txt> : null}
            <Txt variant="label" style={{ flex: 1 }}>{a.title}</Txt>
            {a.new_notes > 0 ? (
              <View style={styles.badge}>
                <Txt variant="caption" color={colors.onBrandPrimary}>
                  {a.new_notes} NEW {a.new_notes === 1 ? "NOTE" : "NOTES"}
                </Txt>
              </View>
            ) : null}
          </View>
          <Txt variant="bodySm" color={colors.onSurfaceSecondary} style={{ marginTop: 4 }}>
            {notice(a)?.text ?? whoPractised(a)}
          </Txt>
          {a.latest_note && !notice(a) ? (
            <Txt variant="bodySm" color={colors.muted} numberOfLines={2} style={{ marginTop: 4 }}>
              {a.latest_note.from_author ? "From whoever recorded it" : a.latest_note.author ?? "A practitioner"}: “{a.latest_note.body}”
            </Txt>
          ) : null}
          {(notice(a)?.next ?? "log") ? (
            <Txt variant="caption" color={colors.brandPrimary} style={{ marginTop: spacing.sm }}>
              {notice(a)?.next ?? (a.checked_in_today ? "YOUR DAY IS LOGGED" : "LOG TODAY WHEN YOU HAVE PRACTISED")}
            </Txt>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.xxl, paddingTop: spacing.lg, borderTopWidth: 1, borderTopColor: colors.divider },
  row: {
    marginTop: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceSecondary,
  },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
    backgroundColor: colors.brandPrimary,
  },
});
