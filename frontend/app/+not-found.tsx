// A mistyped or old link. Without this, visitors met the router's own black
// "Unmatched Route" page.
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { Button, Txt } from "@/src/components/ui";
import { Landscape } from "@/src/scenery/Landscape";
import { sceneForHour } from "@/src/scenery/scenes";
import { colors, spacing } from "@/src/theme";

export default function NotFound() {
  const router = useRouter();
  return (
    <View style={styles.container} testID="not-found">
      <Landscape scene={sceneForHour(12)} veil={0.3} />
      <Txt variant="display" center>無路</Txt>
      <Txt variant="title" center style={{ marginTop: spacing.md }}>There is no path here</Txt>
      <Txt variant="body" center color={colors.onSurfaceSecondary} style={{ marginTop: spacing.sm, maxWidth: 300 }}>
        The link may be old or mistyped. The practice is where you left it.
      </Txt>
      <Button label="Go to Immortal" onPress={() => router.replace("/")} style={{ marginTop: spacing.xl }} testID="not-found-home" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center", padding: spacing.xl },
});
