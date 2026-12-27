// The picture for a practice wherever it appears in a list: the ink-drawn
// practitioner in that practice's own pose, on the same landscapes as the rest
// of the app. Ways of living (food, sleep, seasons) have no pose, so they show
// a single character.
import { StyleSheet, View, type ViewStyle } from "react-native";
import { Image } from "expo-image";

import { Txt } from "@/src/components/ui";
import { SCENES, type Scene } from "@/src/scenery/scenes";
import { colors, fonts } from "@/src/theme";
import { Figure } from "./figure/MoveFigure";
import { coverPose } from "./figure/moves";

const CHARACTERS: Record<string, string> = {
  "yangsheng-diet": "食",
  "sleep-hygiene": "眠",
  "seasonal-living": "時",
  "jing-conservation": "精",
};

const SCENE_ORDER: Scene[] = ["dawn", "day", "dusk"];

function sceneOf(id: string): Scene {
  if (id === "sleep-hygiene") return "night";
  let n = 0;
  for (const c of id) n += c.charCodeAt(0);
  return SCENE_ORDER[n % SCENE_ORDER.length];
}

export function PracticeCover({ practiceId, size, style }: { practiceId: string; size: number; style?: ViewStyle }) {
  const pose = coverPose(practiceId);
  return (
    <View style={[styles.cover, style]}>
      <Image source={SCENES[sceneOf(practiceId)]} style={[StyleSheet.absoluteFill, { opacity: 0.75 }]} contentFit="cover" accessible={false} />
      {pose ? (
        // Views stack above the picture on the web; a bare drawing would sit under it.
        <View><Figure pose={pose} size={size} /></View>
      ) : (
        <Txt style={{ fontFamily: fonts.display, fontSize: size * 0.5, lineHeight: size * 0.62, color: colors.ink }}>
          {CHARACTERS[practiceId] ?? "道"}
        </Txt>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { alignItems: "center", justifyContent: "center", overflow: "hidden", backgroundColor: colors.surfaceSecondary },
});
