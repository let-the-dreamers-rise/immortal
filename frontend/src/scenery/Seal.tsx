// A red name seal (印), the stamp a painter or calligrapher presses into the
// corner of a finished work. Characters read top to bottom, right to left.
import { StyleSheet, View } from "react-native";

import { Txt } from "@/src/components/ui";
import { colors } from "@/src/theme";

type Props = { text: string; size?: number };

export function Seal({ text, size = 44 }: Props) {
  const chars = Array.from(text).slice(0, 4);
  // Two characters stack in one column; four make a two-by-two seal.
  const columns = chars.length > 2 ? [chars.slice(0, 2), chars.slice(2)] : [chars];
  const glyph = size / (chars.length > 2 ? 2.6 : chars.length === 2 ? 2.4 : 1.6);
  return (
    <View
      accessible
      accessibilityLabel={`Seal: ${text}`}
      style={[styles.seal, { width: size, height: size * (chars.length === 2 ? 1.35 : 1), borderRadius: size / 10 }]}
    >
      {[...columns].reverse().map((col, i) => (
        <View key={i} style={styles.column}>
          {col.map((c, j) => (
            <Txt key={j} style={{ color: colors.onSeal, fontSize: glyph, lineHeight: glyph * 1.12, textAlign: "center" }}>
              {c}
            </Txt>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  seal: {
    backgroundColor: colors.seal,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  column: { alignItems: "center", justifyContent: "center", paddingHorizontal: 1 },
});
