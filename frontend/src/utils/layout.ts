// How wide a screen really is. On the web the app sits in a phone-width column
// (app/_layout.tsx), so the window's own width is the wrong number there: the
// Library once drew one 640-pixel card per row on laptops because of it.
import { useCallback, useState } from "react";
import { Platform, useWindowDimensions } from "react-native";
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
