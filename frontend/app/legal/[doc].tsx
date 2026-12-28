// Terms and Privacy Policy, readable in the app and on the web at
// /legal/terms, /legal/privacy and /legal/delete-account (the addresses
// Google Play asks for).
// Open to everyone, signed in or not.
import { ScrollView, Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CaretLeft } from "@/src/components/icons";

import { Txt } from "@/src/components/ui";
import { CONTACT, HEALTH_DATA, PRIVACY, TERMS } from "@/src/legal/generated";

// The public page Google Play asks for: how to delete an Immortal account and
// its data, readable without signing in, at /legal/delete-account.
const DELETE_ACCOUNT = `# Delete your Immortal account

Immortal is a daily Daoist practice app by **Ashwin Goyal**.

## Delete it yourself, in the app

- Open Immortal and sign in.
- Go to **Settings**, then **Delete account**.
- Type DELETE to confirm. Your account is deleted at once.

## Or ask us by email

If you can no longer sign in, email **ashwingoyal2006@gmail.com** from the address you signed up with, with the subject "Delete my Immortal account". We delete it within 30 days and reply when it is done.

## What is deleted

- Your profile, email address and password
- Every journal entry, comment and field note
- Lineages you recorded and the days you logged
- Practice circles you hosted and circles you joined
- Who you follow, who follows you, reminders, reports you sent and blocks
- Usage events tied to your account

Nothing is kept in anonymised form. Two things are not linked to your account and stay until they expire: usage events from before you signed in, which carry only a random device number (400 days), and reports other members sent about you, which moderators keep.

## Delete some of it, and keep the account

You can delete any journal entry, comment, note, lineage or circle on its own page. It disappears at once and is erased within 30 days, or within 180 days if someone had reported it.

## What is not deleted

A membership bought through Google Play or the App Store is not cancelled by deleting your account. Cancel it in your store account settings.
`;
import { goBack } from "@/src/utils/navigation";
import { colors, fonts, spacing } from "@/src/theme";

// Just enough Markdown for the two documents: headings, bullets, tables,
// rules and **bold**.
function Inline({ text, style }: { text: string; style?: any }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return (
    <Text style={style}>
      {parts.map((p, i) =>
        p.startsWith("**") && p.endsWith("**") ? (
          <Text key={i} style={{ fontFamily: fonts.bodySemi }}>
            {p.slice(2, -2)}
          </Text>
        ) : (
          <Text key={i}>{p}</Text>
        )
      )}
    </Text>
  );
}

function Markdown({ source }: { source: string }) {
  const lines = source.split("\n");
  const out: React.ReactNode[] = [];
  lines.forEach((raw, i) => {
    const line = raw.trimEnd();
    if (!line.trim()) return;
    if (line.startsWith("# ")) out.push(<Txt key={i} variant="displaySm" style={styles.h1}>{line.slice(2)}</Txt>);
    else if (line.startsWith("## ")) out.push(<Txt key={i} variant="title" style={styles.h2}>{line.slice(3)}</Txt>);
    else if (line.startsWith("### ")) out.push(<Txt key={i} variant="label" style={styles.h3}>{line.slice(4)}</Txt>);
    else if (/^-{3,}$/.test(line)) out.push(<View key={i} style={styles.rule} />);
    else if (/^\|[\s|:-]+\|$/.test(line)) return; // table separator row
    else if (line.startsWith("|")) {
      const cells = line.split("|").slice(1, -1).map((c) => c.trim());
      out.push(
        <View key={i} style={styles.row}>
          {cells.map((c, j) => (
            <Inline key={j} text={c} style={[styles.p, styles.cell, j === 0 && { fontFamily: fonts.bodyMedium }]} />
          ))}
        </View>
      );
    } else if (/^\s*[-*] /.test(line)) {
      out.push(
        <View key={i} style={styles.bullet}>
          <Text style={styles.p}>•  </Text>
          <Inline text={line.replace(/^\s*[-*] /, "")} style={[styles.p, { flex: 1 }]} />
        </View>
      );
    } else out.push(<Inline key={i} text={line} style={[styles.p, { marginTop: spacing.sm }]} />);
  });
  return <>{out}</>;
}

const PAGES: Record<string, string> = {
  terms: TERMS,
  privacy: PRIVACY,
  "health-data": HEALTH_DATA,
  contact: CONTACT,
  "delete-account": DELETE_ACCOUNT,
};

export default function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const source = (doc && PAGES[doc]) || TERMS;

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.topbar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => goBack(router)} hitSlop={10} testID="legal-back">
          <CaretLeft size={22} color={colors.onSurface} weight="bold" />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: insets.bottom + spacing.xxl, maxWidth: 760, width: "100%", alignSelf: "center" }}>
        <Markdown source={source} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  topbar: { paddingHorizontal: spacing.xl, paddingBottom: spacing.sm },
  h1: { marginBottom: spacing.sm },
  h2: { marginTop: spacing.xl, marginBottom: spacing.xs },
  h3: { marginTop: spacing.lg },
  p: { fontFamily: fonts.body, fontSize: 15, lineHeight: 23, color: colors.onSurfaceSecondary },
  rule: { height: 1, backgroundColor: colors.divider, marginVertical: spacing.lg },
  row: { flexDirection: "row", gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.divider },
  cell: { flex: 1, fontSize: 13, lineHeight: 19 },
  bullet: { flexDirection: "row", marginTop: spacing.xs, paddingLeft: spacing.sm },
});
