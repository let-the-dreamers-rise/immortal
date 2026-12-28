// The three things a person agrees to, each with its own box and none of them
// ticked for them. The journal is separate because what people write there can
// be about their health.
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { Check } from "@/src/components/icons";
import { Txt } from "@/src/components/ui";
import { colors, spacing } from "@/src/theme";
import { LEGAL_VERSION } from "@/src/legal/version";

export type Consent = { adult: boolean; terms: boolean; journal: boolean };
export const NO_CONSENT: Consent = { adult: false, terms: false, journal: false };

export const allAgreed = (c: Consent) => c.adult && c.terms && c.journal;
export const consentBody = (c: Consent) => ({ ...c, version: LEGAL_VERSION });

export function ConsentBoxes({ value, onChange }: { value: Consent; onChange: (c: Consent) => void }) {
  const router = useRouter();
  const link = (label: string, doc: string) => (
    <Txt variant="bodySm" color={colors.brandPrimary} onPress={() => router.push(`/legal/${doc}` as any)}>
      {label}
    </Txt>
  );
  const row = (key: keyof Consent, label: string, children: React.ReactNode) => (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked: value[key] }}
        onPress={() => onChange({ ...value, [key]: !value[key] })}
        hitSlop={10}
        style={[styles.box, value[key] && styles.boxOn]}
        testID={`consent-${key}`}
      >
        {value[key] ? <Check size={14} color={colors.onBrandPrimary} weight="bold" /> : null}
      </Pressable>
      <Txt variant="bodySm" style={{ flex: 1 }}>{children}</Txt>
    </View>
  );
  return (
    <View style={{ gap: spacing.md }}>
      {row("adult", "I am 18 or older", "I am 18 or older.")}
      {row(
        "terms",
        "I agree to the Terms and have read the Privacy Policy",
        <>I agree to the {link("Terms", "terms")} and have read the {link("Privacy Policy", "privacy")}. This is not medical advice.</>
      )}
      {row(
        "journal",
        "Immortal may store what I write in my journal",
        <>Immortal may store my practice, mood and journal, which can say something about my health. I can delete it at any time. {link("How it is used", "health-data")}</>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  boxOn: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
});
