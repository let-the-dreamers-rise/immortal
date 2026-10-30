// A stream, slow wind and a few far-off plucked notes under a session. The
// loop is synthesised by art/soundscape.py, so there is nothing to license.
// It mixes with the spoken steps instead of interrupting them, and the
// choice to have it on or off is remembered on the device.
import { useEffect, useState } from "react";
import { setAudioModeAsync, useAudioPlayer } from "expo-audio";

import { storage } from "@/src/utils/storage";

const KEY = "immortal_soundscape";
const VOLUME = 0.55;

export function useSoundscape(playing: boolean) {
  const player = useAudioPlayer(require("../../assets/audio/stream-and-wind.m4a"));
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    storage.getItem<boolean>(KEY, true).then((v) => setEnabled(v !== false)).catch(() => {});
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "mixWithOthers" }).catch(() => {});
  }, []);

  useEffect(() => {
    try {
      player.loop = true;
      player.volume = VOLUME;
      if (playing && enabled) player.play();
      else player.pause();
    } catch {
      // A browser can refuse to start audio; the session works without it.
    }
  }, [player, playing, enabled]);

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    storage.setItem(KEY, next).catch(() => {});
  };

  return { enabled, toggle };
}
