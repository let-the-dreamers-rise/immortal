// How wide a screen really is. On the web the app sits in a phone-width column
// (app/_layout.tsx), so the window's own width is the wrong number there: the
// Library once drew one 640-pixel card per row on laptops because of it.
import { useCallback, useState } from "react";
import { AppState, Platform, useWindowDimensions } from "react-native";
import { useFocusEffect } from "expo-router";

export const WEB_COLUMN = 560;
/** From this width the web app has room for more than the phone column. */
export const WIDE = 900;

export function useColumnWidth(): number {
  const { width } = useWindowDimensions();
  return Platform.OS === "web" ? Math.min(width, WEB_COLUMN) : width;
}

export function useIsWide(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === "web" && width >= WIDE;
}

/** False while another screen covers this one, so an animation can rest. */
export function useScreenFocused(): boolean {
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, [])
  );
  return focused;
}

const AWAY_MS = 60 * 1000;

/**
 * Load when a screen comes into view, and again when the app itself comes back
 * after a while. Phones keep an app open in the background overnight, so
 * without the second part Today still showed yesterday's finished practice.
 */
export function useLoadOnView(load: () => void) {
  useFocusEffect(
    useCallback(() => {
      load();
      let leftAt = 0;
      const sub = AppState.addEventListener("change", (state) => {
        if (state !== "active") {
          leftAt = leftAt || Date.now();
          return;
        }
        if (leftAt && Date.now() - leftAt >= AWAY_MS) load();
        leftAt = 0;
      });
      return () => sub.remove();
    }, [load])
  );
}
