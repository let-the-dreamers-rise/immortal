// Who should leave a practice out, how to make it gentler and when to stop.
// The text lives on the server (backend/practice_safety.py).
import { Linking, Pressable, StyleSheet, View } from "react-native";

import { Txt } from "@/src/components/ui";
import { colors, radius, spacing } from "@/src/theme";

export type Safety = {
  ask_first: string[];
  gentler: string[];
  stop: string[];
  sources: { title: string; url: string }[];
};

export function SafetyDetails({ safety, showSources = true }: { safety: Safety; showSources?: boolean }) {
  return (
    <View style={styles.box} testID="safety-details">
      <List title="Leave it out, or ask first" lines={safety.ask_first} />
      <List title="Make it gentler" lines={safety.gentler} />
      <List title="Stop when" lines={safety.stop} />
      <Txt variant="caption" style={{ marginTop: spacing.lg, lineHeight: 17 }}>
        {safety.sources.length
          ? "Drawn from published safety guidance, much of it about tai chi, yoga or meditation. "
          : "Written with ordinary care, because we found no study of it. "}
        No doctor has reviewed this page, and it can&apos;t know your history.
      </Txt>
      {showSources && safety.sources.length ? (
        <View style={{ marginTop: spacing.sm }}>
          {safety.sources.map((s) => (
            <Pressable key={s.url} accessibilityRole="link" onPress={() => Linking.openURL(s.url).catch(() => {})} style={{ paddingVertical: 5 }}>
              <Txt variant="caption" color={colors.brandPrimary} style={{ lineHeight: 17 }}>{s.title}</Txt>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function List({ title, lines }: { title: string; lines: string[] }) {
  if (!lines.length) return null;
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Txt variant="label" style={{ marginBottom: spacing.xs }}>{title}</Txt>
      {lines.map((line) => (
        <View key={line} style={styles.line}>
          <View style={styles.dot} />
          <Txt variant="bodySm" color={colors.onSurface} style={{ flex: 1 }}>{line}</Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
    borderLeftWidth: 3,
    borderLeftColor: colors.warning,
    alignSelf: "stretch",
  },
  line: { flexDirection: "row", marginBottom: 6 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.muted, marginTop: 9, marginRight: spacing.sm },
});
