// An ink-drawn practitioner that loops the movement for the current step, so a
// standing set can be followed by eye, not only from the written words.
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { Txt } from "@/src/components/ui";
import { colors } from "@/src/theme";
import { draw } from "./drawing";
import { HEIGHT, WIDTH, type Pose } from "./geometry";
import { sample, type Move } from "./moves";

const FRAME_MS = 33;

function useClock(playing: boolean, restartKey: string, move: unknown): number {
  const [t, setT] = useState(0);
  const banked = useRef(0);
  const startedAt = useRef<number | null>(null);

  useEffect(() => {
    banked.current = 0;
    // A restart while playing begins timing again from now.
    if (startedAt.current !== null) startedAt.current = Date.now();
    setT(0);
  }, [restartKey, move]);

  useEffect(() => {
    if (!playing) return;
    startedAt.current = Date.now();
    let frame: ReturnType<typeof requestAnimationFrame> | null = null;
    let last = 0;
    const tick = () => {
      const now = Date.now();
      if (now - last >= FRAME_MS) {
        last = now;
        setT(banked.current + (now - (startedAt.current ?? now)) / 1000);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      if (startedAt.current !== null) banked.current += (Date.now() - startedAt.current) / 1000;
      startedAt.current = null;
    };
  }, [playing]);

  return t;
}

const PALETTE = {
  ink: colors.onSurface,
  jacket: "#FBF8F1",
  fold: "#8B857A",
  trousers: "#3B3935",
  sheen: "#4C4A45",
  skin: "#E6C4A4",
  sash: colors.brandPrimary,
  cushion: colors.brandTertiary,
  ground: "#CFC8B8",
  glow: "#C08A3E",
  ball: colors.brandPrimary,
};

/** The practitioner holding one pose. */
export function Figure({ pose, size }: { pose: Pose; size: number }) {
  return (
    <Svg width={size} height={(size * HEIGHT) / WIDTH} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
      {draw(pose, PALETTE).map((m, i) => (
        <Path
          key={i}
          d={m.d}
          fill={m.fill ?? "none"}
          stroke={m.stroke}
          strokeWidth={m.width}
          strokeDasharray={m.dash}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={m.opacity}
        />
      ))}
    </Svg>
  );
}

export function MoveFigure({
  move,
  playing = true,
  restartKey,
  showCue = true,
  size = 180,
  label,
}: {
  move: Move;
  playing?: boolean;
  /** Changing this starts the loop again from its first pose, e.g. when a new step begins. */
  restartKey?: string | number;
  showCue?: boolean;
  size?: number;
  /** Read by screen readers in place of the drawing. */
  label: string;
}) {
  const t = useClock(playing, `${restartKey ?? ""}`, move);
  const s = sample(move, t);

  return (
    <View style={styles.wrap} accessible accessibilityRole="image" accessibilityLabel={label} testID="move-figure">
      <Figure pose={s.pose} size={size} />
      <Txt variant="caption" color={colors.brandSecondary} center style={styles.cue}>
        {showCue && s.cue ? s.cue.toUpperCase() : " "}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center" },
  cue: { marginTop: 2, minHeight: 16, letterSpacing: 1.2 },
});
