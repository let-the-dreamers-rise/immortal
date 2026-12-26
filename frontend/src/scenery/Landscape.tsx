// A shanshui landscape behind a screen. It drifts very slowly, the way mist
// moves, so the page feels alive without anything asking for attention.
import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View, type ViewStyle } from "react-native";
import { Image, type ImageContentPosition } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";

import { SCENES, type Scene } from "./scenes";

type Props = {
  scene: Scene;
  /** Paper laid over the picture, 0 to 1, so text on top stays readable. */
  veil?: number;
  veilColor?: string;
  /** Fade the bottom edge into this colour, for a picture that ends a section. */
  fadeTo?: string;
  /** Where that fade starts, 0 at the top to 1. Start it higher when text sits on the picture. */
  fadeFrom?: number;
  position?: ImageContentPosition;
  style?: ViewStyle;
};

const DRIFT_MS = 24000;

export function Landscape({ scene, veil = 0, veilColor = "#F7F5F0", fadeTo, fadeFrom = 0.55, position = "bottom", style }: Props) {
  const t = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: DRIFT_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration: DRIFT_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [t]);

  const scale = t.interpolate({ inputRange: [0, 1], outputRange: [1.04, 1.09] });
  const translateX = t.interpolate({ inputRange: [0, 1], outputRange: [-6, 6] });

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale }, { translateX }] }]}>
        <Image
          source={SCENES[scene]}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition={position}
          transition={600}
          accessible={false}
        />
      </Animated.View>
      {veil > 0 ? <View style={[StyleSheet.absoluteFill, { backgroundColor: veilColor, opacity: veil }]} /> : null}
      {fadeTo ? (
        <LinearGradient
          colors={["transparent", fadeTo]}
          locations={[fadeFrom, 1]}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
    </View>
  );
}
