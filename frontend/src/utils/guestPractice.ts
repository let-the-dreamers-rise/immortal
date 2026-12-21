// A practice finished before signing up still counts.
//
// A visitor tries three breaths, likes it, and creates an account. Before
// this, Today then said "No days yet" and offered the same breaths again, as
// if the first practice never happened. Now the finished practice waits here
// and is counted as soon as the new account is set up, if it is still the
// same day.
import { storage } from "@/src/utils/storage";
import { apiFetch } from "@/src/api/client";

const KEY = "immortal.guest_practice";

function localDay(d = new Date()) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export async function rememberGuestPractice(practiceId: string, seconds: number) {
  await storage.setItem(KEY, `${localDay()}|${Math.round(seconds)}|${practiceId}`);
}

/** Count a guest's practice from today on the new account. Never throws. */
export async function claimGuestPractice(): Promise<boolean> {
  const raw = await storage.getItem<string | null>(KEY, null);
  if (!raw || typeof raw !== "string") return false;
  await storage.removeItem(KEY);
  const [day, secs, ...rest] = raw.split("|");
  const practiceId = rest.join("|");
  if (day !== localDay() || !practiceId) return false;
  try {
    await apiFetch("/logs", {
      method: "POST",
      body: {
        body: "",
        nothing_happened: true,
        visibility: "private",
        practice_ids: [practiceId],
        duration_seconds: Math.max(0, Math.min(6 * 3600, Number(secs) || 0)),
      },
    });
    return true;
  } catch {
    return false;
  }
}
