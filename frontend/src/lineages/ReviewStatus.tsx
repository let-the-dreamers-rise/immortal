// What the author sees about the safety check: where it stands, who can see
// the practice meanwhile, and what to do next.
import { StyleSheet, View } from "react-native";

import { Button, Txt } from "@/src/components/ui";
import { radius, spacing } from "@/src/theme";
import type { Lineage } from "./types";

export const STATUS_LABEL = {
  pending: "WAITING FOR A SAFETY CHECK · ONLY YOU CAN SEE IT",
  changes: "CHANGES ASKED FOR · ONLY YOU CAN SEE IT",
  declined: "NOT ACCEPTED · ONLY YOU CAN SEE IT",
  approved: "",
} as const;

export function ReviewStatus({ lineage, onEdit }: { lineage: Lineage; onEdit: () => void }) {
  const status = lineage.review_status;
  if (!lineage.is_author || status === "approved") return null;
  const text = {
    pending: {
      title: "Waiting for a safety check",
      body: "A person reads every practice before anyone else can see it. You can practise it and log your days meanwhile. The answer will show here and on Today.",
    },
    changes: {
      title: "A few changes first",
      body: "Whoever checked it asked for this. Edit it and send it again.",
    },
    declined: {
      title: "This one can't be shared",
      body: "It stays here for you, but nobody else will see it.",
    },
  }[status];
  return (
    <View style={styles.box} testID={`review-status-${status}`}>
      <Txt variant="label">{text.title}</Txt>
      <Txt variant="bodySm" style={{ marginTop: spacing.xs }}>{text.body}</Txt>
      {status !== "pending" && lineage.review_note ? (
        <Txt variant="body" style={{ marginTop: spacing.md }} testID="review-note">“{lineage.review_note}”</Txt>
      ) : null}
      {status !== "declined" ? (
        <Button
          label={status === "changes" ? "Edit and send again" : "Edit what you wrote"}
          small
          variant={status === "changes" ? "primary" : "secondary"}
          onPress={onEdit}
          style={{ marginTop: spacing.md, alignSelf: "flex-start" }}
          testID="lineage-edit"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: "#F0E6D0",
  },
});
