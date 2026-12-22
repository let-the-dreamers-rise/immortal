// Which ink-wash landscape belongs to which part of the day. The pictures are
// rendered in Blender by art/landscape.py, so they can be regenerated.

export type Scene = "dawn" | "day" | "dusk" | "night";

export const SCENES: Record<Scene, number> = {
  dawn: require("../../assets/images/landscape/dawn.jpg"),
  day: require("../../assets/images/landscape/day.jpg"),
  dusk: require("../../assets/images/landscape/dusk.jpg"),
  night: require("../../assets/images/landscape/night.jpg"),
};

/** The Today screen's phase names, folded into four pictures. */
export function sceneForPhase(phase?: string | null): Scene {
  if (phase === "dawn") return "dawn";
  if (phase === "dusk") return "dusk";
  if (phase === "night") return "night";
  return "day";
}

/** Same boundaries as the server's phases, from the device's own clock. */
export function sceneForHour(hour: number): Scene {
  if (hour >= 4 && hour < 7) return "dawn";
  if (hour >= 7 && hour < 18) return "day";
  if (hour >= 18 && hour < 21) return "dusk";
  return "night";
}

export const isDark = (scene: Scene) => scene === "night";
