// Offered once, on the first counted day: the moment someone has just felt
// what a practice is like is the best moment to ask whether they want a nudge
// tomorrow. A phone schedules its own notification; a browser cannot, so on
// the web it is an email, and the offer stays hidden until the server can
// really send one.
import { useEffect, useState } from "react";
import { Linking, Platform, StyleSheet, View } from "react-native";

import { Button, Chip, Txt } from "@/src/components/ui";
import { apiFetch, errorMessage } from "@/src/api/client";
import { track } from "@/src/analytics/track";
import { useAuth, type User } from "@/src/context/AuthContext";
import { requestReminderPermission, scheduleDailyReminder } from "@/src/utils/reminders";
import { storage } from "@/src/utils/storage";
import { colors, radius, spacing } from "@/src/theme";

const IS_WEB = Platform.OS === "web";
const TIMES = [
  { h: 7, label: "7:00 AM" },
  { h: 8, label: "8:00 AM" },
  { h: 12, label: "12:00 PM" },
  { h: 18, label: "6:00 PM" },
  { h: 21, label: "9:00 PM" },
];

/** The offered time closest to when they practised today. */
function nearestTime(hour: number) {
  return TIMES.reduce((best, t) => (Math.abs(t.h - hour) < Math.abs(best.h - hour) ? t : best)).h;
}

export function ReminderOffer() {
  const { user, setUser, providers } = useAuth();
  const [hour, setHour] = useState(() => nearestTime(new Date().getHours()));
  const [state, setState] = useState<"checking" | "open" | "closed" | "set">("checking");
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dismissKey = user ? `immortal.reminder_offer.${user.user_id}` : null;
  useEffect(() => {
    if (!dismissKey) return;
    let live = true;
    storage.getItem<boolean>(dismissKey, false).then((dismissed) => {
      if (live) setState((s) => (s === "checking" ? (dismissed ? "closed" : "open") : s));
    });
    return () => {
      live = false;
    };
  }, [dismissKey]);

  const already = IS_WEB ? user?.email_reminder_enabled : user?.reminder_enabled;
  const available = !IS_WEB || !!providers.email_reminders;
  if (!user || !dismissKey || !available || state === "checking" || state === "closed") return null;
  if (already && state !== "set") return null;

  const dismiss = () => {
    setState("closed");
    storage.setItem(dismissKey, true);
  };

  const accept = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (!IS_WEB) {
        const outcome = await requestReminderPermission();
        setBlocked(outcome === "blocked");
        if (outcome !== "granted") return;
        await scheduleDailyReminder(hour, 0);
      }
      const res = await apiFetch<{ user: User }>("/profile/reminder", {
        method: "PATCH",
        body: { enabled: true, hour, minute: 0, channel: IS_WEB ? "email" : "phone" },
      });
      setState("set");
      setUser(res.user);
      track("reminder_set", { from: "offer", channel: IS_WEB ? "email" : "phone", hour });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const when = TIMES.find((t) => t.h === hour)?.label;
  if (state === "set") {
    return (
      <View style={styles.box} testID="reminder-offer-set">
        <Txt variant="bodySm">
          {IS_WEB
            ? `Done. We’ll email you at ${when} on days you haven’t practised yet. You can change this in Settings.`
            : `Done. Your phone will remind you at ${when} each day. You can change this in Settings.`}
        </Txt>
      </View>
    );
  }

  return (
    <View style={styles.box} testID="reminder-offer">
      <Txt variant="label">Shall we remind you tomorrow?</Txt>
      <Txt variant="bodySm" color={colors.muted} style={{ marginTop: spacing.xs }}>
        {IS_WEB ? "One short email a day, only if you haven’t practised yet." : "One quiet notification a day."}
      </Txt>
      <View style={styles.times}>
        {TIMES.map((t) => (
          <Chip key={t.h} label={t.label} active={hour === t.h} onPress={() => setHour(t.h)} testID={`reminder-offer-${t.h}`} />
        ))}
      </View>
      {blocked ? (
        <View style={{ marginTop: spacing.md }}>
          <Txt variant="bodySm" color={colors.onSurfaceSecondary} style={{ marginBottom: spacing.sm }}>
            Notifications are turned off for this app. You can allow them in your phone’s settings.
          </Txt>
          <Button label="Open Settings" variant="ghost" small onPress={() => Linking.openSettings()} testID="reminder-offer-settings" />
        </View>
      ) : null}
      {error ? (
        <Txt variant="bodySm" color={colors.error} style={{ marginTop: spacing.md }}>{error}</Txt>
      ) : null}
      <View style={styles.actions}>
        <Button label="Remind me" small onPress={accept} loading={busy} testID="reminder-offer-accept" />
        <Button label="No thanks" variant="ghost" small onPress={dismiss} testID="reminder-offer-dismiss" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: spacing.xl,
    padding: spacing.lg,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  times: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.md },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.lg },
});
