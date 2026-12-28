import { useEffect, useRef, useState } from "react";
import { Linking, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X, SignOut, Bell, Trash, Crown, Key } from "@/src/components/icons";

import { Button, Chip, Divider, Txt } from "@/src/components/ui";
import { apiFetch, errorMessage } from "@/src/api/client";
import { notify } from "@/src/utils/feedback";
import { useAuth } from "@/src/context/AuthContext";
import * as purchases from "@/src/billing/purchases";
import { cancelDailyReminder, requestReminderPermission, scheduleDailyReminder } from "@/src/utils/reminders";
import { colors, fonts, radius, spacing } from "@/src/theme";
import { goBack } from "@/src/utils/navigation";
import { setUsageOn, usageOn } from "@/src/analytics/track";
import { exportMyData } from "@/src/utils/exportData";
import { shareApp } from "@/src/utils/share";
import { shortDate } from "@/src/utils/format";

// A browser cannot schedule a notification, so there the reminder is an email.
const IS_WEB = Platform.OS === "web";

const TIME_PRESETS = [
  { h: 6, m: 0, label: "6:00 AM" },
  { h: 7, m: 0, label: "7:00 AM" },
  { h: 8, m: 0, label: "8:00 AM" },
  { h: 12, m: 0, label: "12:00 PM" },
  { h: 18, m: 0, label: "6:00 PM" },
  { h: 21, m: 0, label: "9:00 PM" },
];

export default function Settings() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState("");
  const [deleting, setDeleting] = useState(false);
  const { user, setUser, logout, logoutEverywhere, changePassword, isPremium, refreshPremium, providers } = useAuth();
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pwBusy, setPwBusy] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [name, setName] = useState(user?.display_name || "");
  const [bio, setBio] = useState(user?.bio || "");
  // Opened straight from a link, this screen mounts before the account is known.
  const loadedFor = useRef(user?.user_id);
  useEffect(() => {
    if (!user || loadedFor.current === user.user_id) return;
    loadedFor.current = user.user_id;
    setName(user.display_name || "");
    setBio(user.bio || "");
    setRemEnabled((IS_WEB ? user.email_reminder_enabled : user.reminder_enabled) ?? false);
    setRemHour(user.reminder_hour ?? 8);
  }, [user]);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [remEnabled, setRemEnabled] = useState((IS_WEB ? user?.email_reminder_enabled : user?.reminder_enabled) ?? false);
  const [remHour, setRemHour] = useState(user?.reminder_hour ?? 8);
  const [blocked, setBlocked] = useState(false);
  // Someone who already has it on can always turn it off.
  const webReminders = !!providers.email_reminders || remEnabled;
  const [usage, setUsage] = useState(true);
  const [exporting, setExporting] = useState(false);
  useEffect(() => {
    usageOn().then(setUsage);
  }, []);
  const toggleUsage = () => {
    setUsage(!usage);
    setUsageOn(!usage).catch(() => setUsage(usage));
  };
  const downloadData = async () => {
    setExporting(true);
    try {
      await exportMyData();
    } catch (e) {
      notify("Could not get your data", errorMessage(e));
    } finally {
      setExporting(false);
    }
  };
  const [profileErr, setProfileErr] = useState<string | null>(null);

  // The reminder itself lives on the phone; the server copy only restores it
  // on a new device, so a failed save is worth a word but not a rollback.
  const persistReminder = async (enabled: boolean, hour: number) => {
    try {
      const res = await apiFetch<{ user: any }>("/profile/reminder", {
        method: "PATCH",
        body: { enabled, hour, minute: 0, channel: IS_WEB ? "email" : "phone" },
      });
      setUser(res.user);
      return true;
    } catch (e) {
      notify(IS_WEB ? "The reminder was not changed" : "Reminder set on this phone only", errorMessage(e));
      return false;
    }
  };

  const toggleReminder = async () => {
    if (IS_WEB) {
      // The server sends this one, so it is only on once the server says so.
      if (await persistReminder(!remEnabled, remHour)) setRemEnabled(!remEnabled);
      return;
    }
    if (!remEnabled) {
      const outcome = await requestReminderPermission();
      if (outcome === "blocked") {
        setBlocked(true);
        return;
      }
      if (outcome !== "granted") return;
      setBlocked(false);
      setRemEnabled(true);
      await scheduleDailyReminder(remHour, 0, user?.path_choice);
      await persistReminder(true, remHour);
    } else {
      setRemEnabled(false);
      await cancelDailyReminder();
      await persistReminder(false, remHour);
    }
  };

  const chooseTime = async (h: number) => {
    if (IS_WEB) {
      if (await persistReminder(true, h)) setRemHour(h);
      return;
    }
    setRemHour(h);
    if (remEnabled) {
      await scheduleDailyReminder(h, 0, user?.path_choice);
      await persistReminder(true, h);
    }
  };

  const save = async () => {
    if (busy) return;
    setSaved(false);
    setProfileErr(null);
    if (name.trim().length < 2) {
      setProfileErr("Your display name needs at least 2 characters.");
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch<{ user: any }>("/profile", { method: "PATCH", body: { display_name: name, bio } });
      setUser(res.user);
      setSaved(true);
    } catch (e) {
      setProfileErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const submitPassword = async () => {
    setPwMsg(null);
    if (newPw.length < 8) {
      setPwMsg({ ok: false, text: "Use at least 8 characters." });
      return;
    }
    setPwBusy(true);
    try {
      await changePassword(user?.has_password ? currentPw : null, newPw);
      setCurrentPw("");
      setNewPw("");
      setPwMsg({ ok: true, text: "Password updated. Other devices have been signed out." });
    } catch (e: any) {
      setPwMsg({ ok: false, text: e?.message ?? "Could not update your password." });
    } finally {
      setPwBusy(false);
    }
  };

  const restorePurchases = async () => {
    setRestoring(true);
    try {
      const found = await purchases.restore();
      await refreshPremium();
      notify(found ? "Restored" : "Nothing to restore", found ? "Your Inner Chamber membership is active." : "No active membership was found for this store account.");
    } catch (e: any) {
      notify("Restore failed", e?.message ?? "Please try again.");
    } finally {
      setRestoring(false);
    }
  };

  const signOutEverywhere = async () => {
    try {
      await logoutEverywhere();
    } catch (e: any) {
      notify("Could not sign out", e?.message ?? "Please try again.");
    }
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      await apiFetch("/account", { method: "DELETE", body: { confirm: confirmDelete } });
      await logout();
    } catch (e: any) {
      notify("Could not delete", e?.message ?? "Please try again.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => goBack(router)} hitSlop={10} testID="settings-close-button">
          <X size={24} color={colors.onSurfaceSecondary} weight="regular" />
        </Pressable>
        <Txt variant="label">Settings</Txt>
        <View style={{ width: 24 }} />
      </View>

      <KeyboardAwareScrollView
        contentContainerStyle={{ padding: spacing.xl, paddingBottom: insets.bottom + spacing.xl }}
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
      >
        <Txt variant="caption" style={{ marginBottom: spacing.xs }}>DISPLAY NAME</Txt>
        <TextInput value={name} onChangeText={setName} maxLength={40} style={styles.input} placeholderTextColor={colors.muted} testID="settings-name-input" />

        <Txt variant="caption" style={{ marginTop: spacing.lg, marginBottom: spacing.xs }}>BIO</Txt>
        <TextInput
          value={bio}
          onChangeText={setBio}
          placeholder="A line about your practice…"
          placeholderTextColor={colors.muted}
          multiline
          maxLength={280}
          style={[styles.input, { minHeight: 90, textAlignVertical: "top" }]}
          testID="settings-bio-input"
        />

        <Button label="Save changes" onPress={save} loading={busy} style={{ marginTop: spacing.lg }} testID="settings-save-button" />
        {saved ? <Txt variant="bodySm" color={colors.success} center style={{ marginTop: spacing.sm }}>Saved.</Txt> : null}
        {profileErr ? <Txt variant="bodySm" color={colors.error} center style={{ marginTop: spacing.sm }}>{profileErr}</Txt> : null}

        <Divider style={{ marginVertical: spacing.xxl }} />

        {/* Daily reminder */}
        <View style={styles.remHeader}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Bell size={18} color={colors.brandPrimary} weight="regular" />
            <Txt variant="label" style={{ marginLeft: spacing.sm }}>Daily reminder</Txt>
          </View>
          <Pressable onPress={toggleReminder} disabled={IS_WEB && !webReminders} accessibilityRole="switch" accessibilityLabel="Daily reminder" accessibilityState={{ checked: remEnabled }} testID="reminder-toggle" style={[styles.switch, remEnabled && styles.switchOn, IS_WEB && !webReminders && { opacity: 0.4 }]}>
            <View style={[styles.knob, remEnabled && styles.knobOn]} />
          </Pressable>
        </View>
        <Txt variant="bodySm" style={{ marginTop: spacing.xs }}>
          A gentle nudge to practice and log, tuned to your path.
        </Txt>
        {blocked ? (
          <View style={styles.blockedBox}>
            <Txt variant="bodySm" color={colors.onSurfaceSecondary} style={{ marginBottom: spacing.sm }}>
              Notifications are turned off for this app. Enable them in Settings to receive your daily nudge.
            </Txt>
            <Button label="Open Settings" variant="ghost" small onPress={() => Linking.openSettings()} testID="reminder-open-settings" />
          </View>
        ) : null}
        {remEnabled ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.md }}>
            {TIME_PRESETS.map((t) => (
              <Chip key={t.label} label={t.label} active={remHour === t.h} onPress={() => chooseTime(t.h)} testID={`reminder-time-${t.h}`} />
            ))}
          </View>
        ) : null}
        {IS_WEB ? (
          <Txt variant="caption" style={{ marginTop: spacing.sm }}>
            {webReminders
              ? "In the browser this is one email a day, sent only if you haven’t practised yet."
              : "Reminders will come with the phone app. Until then, tie your practice to something you already do, like the first cup of tea."}
          </Txt>
        ) : null}

        <Divider style={{ marginVertical: spacing.xxl }} />

        {/* Membership. Hidden until the store can actually sell it: a button
            that leads to "not available here" fails Play review and confuses
            people. A member who already has it still sees it. */}
        {purchases.purchasesAvailable() || isPremium ? (
          <>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Crown size={18} color={colors.brandPrimary} weight="regular" />
          <Txt variant="label" style={{ marginLeft: spacing.sm }}>Inner Chamber membership</Txt>
        </View>
        <Txt variant="bodySm" style={{ marginTop: spacing.xs }} testID="settings-membership-status">
          {isPremium
            ? user?.premium_expires_at
              ? `Active. Renews or ends on ${shortDate(user.premium_expires_at)}.`
              : "Active."
            : "Not a member. The Year 2 path and unlimited lineages are part of the membership."}
        </Txt>
        <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.md, flexWrap: "wrap" }}>
          <Button
            label={isPremium ? "Manage" : "See membership"}
            small
            onPress={() => (isPremium ? purchases.openCustomerCenter().catch(() => {}) : router.push("/paywall"))}
            testID="settings-membership-button"
          />
          {purchases.purchasesAvailable() ? (
            <Button label="Restore purchases" variant="ghost" small loading={restoring} onPress={restorePurchases} testID="settings-restore-button" />
          ) : null}
        </View>

        <Divider style={{ marginVertical: spacing.xxl }} />
          </>
        ) : null}

        {/* Password */}
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Key size={18} color={colors.brandPrimary} weight="regular" />
          <Txt variant="label" style={{ marginLeft: spacing.sm }}>{user?.has_password ? "Change password" : "Add a password"}</Txt>
        </View>
        {!user?.has_password ? (
          <Txt variant="bodySm" style={{ marginTop: spacing.xs }}>
            You sign in with Google. Adding a password lets you sign in with your email too.
          </Txt>
        ) : (
          <TextInput
            value={currentPw}
            onChangeText={setCurrentPw}
            placeholder="Current password"
            placeholderTextColor={colors.muted}
            secureTextEntry
            maxLength={128}
            autoCapitalize="none"
            style={[styles.input, { marginTop: spacing.md }]}
            testID="settings-current-password"
          />
        )}
        <TextInput
          value={newPw}
          onChangeText={setNewPw}
          placeholder="New password (8+ characters)"
          placeholderTextColor={colors.muted}
          secureTextEntry
          maxLength={128}
          autoCapitalize="none"
          style={[styles.input, { marginTop: spacing.md }]}
          testID="settings-new-password"
        />
        {pwMsg ? (
          <Txt variant="bodySm" color={pwMsg.ok ? colors.success : colors.error} style={{ marginTop: spacing.sm }}>
            {pwMsg.text}
          </Txt>
        ) : null}
        <Button label="Save password" variant="secondary" small loading={pwBusy} onPress={submitPassword} style={{ marginTop: spacing.md }} testID="settings-save-password" />

        <Divider style={{ marginVertical: spacing.xxl }} />

        {/* What a member can do with their own data, without writing to anyone. */}
        <Txt variant="label">Your data</Txt>
        <View style={[styles.remHeader, { marginTop: spacing.md }]}>
          <Txt variant="bodySm" style={{ flex: 1, marginRight: spacing.lg }}>
            Send usage numbers and error reports, so we can see what helps and what breaks. Never anything you write.
          </Txt>
          <Pressable onPress={toggleUsage} accessibilityRole="switch" accessibilityLabel="Send usage numbers" accessibilityState={{ checked: usage }} testID="usage-toggle" style={[styles.switch, usage && styles.switchOn]}>
            <View style={[styles.knob, usage && styles.knobOn]} />
          </Pressable>
        </View>
        <Button label="Download my data" variant="secondary" small loading={exporting} onPress={downloadData} style={{ marginTop: spacing.md }} testID="settings-export" />

        <Divider style={{ marginVertical: spacing.xxl }} />

        <Pressable onPress={shareApp} style={styles.logout} testID="settings-share-link">
          <Txt variant="bodySm" color={colors.brandPrimary}>Share Immortal with someone</Txt>
        </Pressable>
        <Pressable onPress={() => router.push("/blocked")} style={styles.logout} testID="settings-blocked-link">
          <Txt variant="bodySm" color={colors.onSurfaceSecondary}>Blocked people</Txt>
        </Pressable>
        {user?.is_moderator ? (
          <Pressable onPress={() => router.push("/moderation")} style={styles.logout} testID="settings-moderation-link">
            <Txt variant="bodySm" color={colors.onSurfaceSecondary}>Review reports</Txt>
          </Pressable>
        ) : null}
        {user?.is_moderator ? (
          <Pressable onPress={() => router.push("/stats")} style={styles.logout} testID="settings-stats-link">
            <Txt variant="bodySm" color={colors.onSurfaceSecondary}>Usage</Txt>
          </Pressable>
        ) : null}
        <Pressable onPress={() => router.push("/legal/terms")} style={styles.logout} testID="settings-terms-link">
          <Txt variant="bodySm" color={colors.onSurfaceSecondary}>Terms of Service</Txt>
        </Pressable>
        <Pressable onPress={() => router.push("/legal/privacy")} style={styles.logout} testID="settings-privacy-link">
          <Txt variant="bodySm" color={colors.onSurfaceSecondary}>Privacy Policy</Txt>
        </Pressable>
        <Pressable onPress={() => router.push("/legal/health-data")} style={styles.logout} testID="settings-health-data-link">
          <Txt variant="bodySm" color={colors.onSurfaceSecondary}>Health Data Notice</Txt>
        </Pressable>
        <Pressable onPress={() => router.push("/legal/contact")} style={styles.logout} testID="settings-contact-link">
          <Txt variant="bodySm" color={colors.onSurfaceSecondary}>Complaints and contact</Txt>
        </Pressable>

        <Divider style={{ marginVertical: spacing.xxl }} />

        <Pressable onPress={logout} style={styles.logout} testID="settings-logout-button">
          <SignOut size={20} color={colors.error} weight="regular" />
          <Txt variant="label" color={colors.error} style={{ marginLeft: spacing.sm }}>Sign out</Txt>
        </Pressable>
        <Pressable onPress={signOutEverywhere} style={styles.logout} testID="settings-logout-all-button">
          <Txt variant="bodySm" color={colors.error}>Sign out on all devices</Txt>
        </Pressable>

        <Divider style={{ marginVertical: spacing.xxl }} />

        <Txt variant="label" color={colors.error}>Delete account</Txt>
        <Txt variant="caption" style={{ marginTop: spacing.xs, lineHeight: 18 }}>
          This erases your profile, every reflection you have written, your comments, the circles you
          host, and who you follow. It cannot be undone. Anything you shared publicly may already have
          been read by others.
        </Txt>
        <TextInput
          value={confirmDelete}
          onChangeText={setConfirmDelete}
          placeholder="Type DELETE to confirm"
          placeholderTextColor={colors.muted}
          autoCapitalize="characters"
          autoCorrect={false}
          style={styles.input}
          testID="settings-delete-confirm-input"
        />
        <Pressable
          onPress={deleteAccount}
          disabled={confirmDelete.trim().toUpperCase() !== "DELETE" || deleting}
          style={[
            styles.logout,
            { opacity: confirmDelete.trim().toUpperCase() === "DELETE" && !deleting ? 1 : 0.4 },
          ]}
          testID="settings-delete-account-button"
        >
          <Trash size={20} color={colors.error} weight="regular" />
          <Txt variant="label" color={colors.error} style={{ marginLeft: spacing.sm }}>
            {deleting ? "Deleting…" : "Delete my account"}
          </Txt>
        </Pressable>

        <Txt variant="caption" center style={{ marginTop: spacing.xxl, lineHeight: 16 }}>
          Immortal is a space for historical exploration and personal practice — not medical advice.
        </Txt>
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  input: {
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.onSurface,
  },
  logout: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.md,
  },
  remHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  switch: { width: 48, height: 28, borderRadius: 14, backgroundColor: colors.surfaceTertiary, borderWidth: 1, borderColor: colors.border, padding: 2, justifyContent: "center" },
  switchOn: { backgroundColor: colors.brandPrimary, borderColor: colors.brandPrimary },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.surface },
  knobOn: { alignSelf: "flex-end" },
  blockedBox: { marginTop: spacing.md, padding: spacing.lg, backgroundColor: colors.surfaceSecondary, borderRadius: radius.md },
});
