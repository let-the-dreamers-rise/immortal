// Sharing Immortal: the native share sheet on phones, the browser's share
// sheet where there is one, and a copied link everywhere else.
import { Platform, Share } from "react-native";

import { notify } from "./feedback";
import { track } from "@/src/analytics/track";

// The public web address. On the web it is whatever address the app was opened at;
// phone builds get it from EXPO_PUBLIC_APP_URL (eas.json).
export const APP_URL =
  (Platform.OS === "web" && typeof window !== "undefined" && window.location?.origin) ||
  process.env.EXPO_PUBLIC_APP_URL ||
  "https://live.d3i7j77mpp2ln4.amplifyapp.com";

const TEXT = "Five quiet minutes a day of Chinese Daoist practice, guided step by step. Try three breaths, no account needed:";

export function shareApp() {
  track("invite_shared", { kind: "app" });
  return shareLink("Immortal", TEXT, APP_URL);
}

export function lineageUrl(lineageId: string) {
  return `${APP_URL}/lineage/${encodeURIComponent(lineageId)}`;
}

/** An invitation to carry one lineage together; the link opens a preview for people without an account. */
export function shareLineage(lineageId: string, title: string, minutes: number) {
  const text = `I'm carrying "${title}" on Immortal, from ${minutes} ${minutes === 1 ? "minute" : "minutes"} a day. Carry it with me:`;
  track("invite_shared", { kind: "lineage", lineage_id: lineageId });
  return shareLink(title, text, lineageUrl(lineageId));
}

async function shareLink(title: string, text: string, url: string) {
  if (Platform.OS !== "web") {
    await Share.share({ message: `${text} ${url}` }).catch(() => {});
    return;
  }
  const nav: any = typeof navigator !== "undefined" ? navigator : null;
  if (nav?.share) {
    // A dismissed sheet rejects; that is the person's choice, not an error.
    await nav.share({ title, text, url }).catch(() => {});
    return;
  }
  try {
    await nav.clipboard.writeText(`${text} ${url}`);
    notify("Link copied", "Paste it into an email or a message.");
  } catch {
    notify(`Share ${title}`, `${text} ${url}`);
  }
}
