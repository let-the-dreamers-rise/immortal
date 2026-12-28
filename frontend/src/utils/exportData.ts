// A member's own copy of everything they gave Immortal, as one JSON file.
import { Platform, Share } from "react-native";

import { apiFetch } from "@/src/api/client";
import { notify } from "./feedback";
import { APP_URL } from "./share";

// Android refuses to pass much more than this through the share sheet.
const MAX_SHARED_TEXT = 200_000;

export async function exportMyData() {
  const text = JSON.stringify(await apiFetch("/account/export"), null, 2);
  if (Platform.OS === "web") {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "immortal-my-data.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return;
  }
  if (text.length > MAX_SHARED_TEXT) {
    notify("Too long to share from the phone", `Sign in at ${APP_URL} and choose Settings, then Download my data.`);
    return;
  }
  await Share.share({ title: "My Immortal data", message: text });
}
