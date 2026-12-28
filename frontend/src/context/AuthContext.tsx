import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { apiFetch, setAuthReady, setAuthToken, setOnSessionEnded } from "@/src/api/client";
import { getGoogleIdToken, googleSignOut, nativeGoogleAvailable } from "@/src/auth/google";
import * as purchases from "@/src/billing/purchases";
import { storage } from "@/src/utils/storage";
import { cancelDailyReminder, restoreReminder, setLineageNudges } from "@/src/utils/reminders";
import { claimGuestPractice } from "@/src/utils/guestPractice";
import { consentBody, type Consent } from "@/src/legal/ConsentBoxes";
import { track } from "@/src/analytics/track";

const TOKEN_KEY = "immortality_session_token";
// The last profile the server returned, so a phone with no signal (or a
// server having a bad minute) opens the app instead of the sign-in screen.
const USER_CACHE_KEY = "immortality_user_cache";

export type User = {
  user_id: string;
  display_name: string;
  picture?: string | null;
  intention?: string | null;
  path_choice?: string | null;
  bio?: string | null;
  onboarded: boolean;
  reminder_enabled?: boolean;
  reminder_hour?: number;
  reminder_minute?: number;
  /** The web reminder; reminder_enabled is the phone's own. */
  email_reminder_enabled?: boolean;
  created_at?: string;
  auth_provider?: string;
  has_password?: boolean;
  is_premium?: boolean;
  premium_expires_at?: string | null;
  is_moderator?: boolean;
  /** The version of the Terms and Privacy Policy this member agreed to. */
  legal_version?: string | null;
  legal_accepted_at?: string | null;
};

type Providers = { google: boolean; password_reset: boolean; email_reminders?: boolean };
type SessionResponse = { session_token: string; user: User };

type AuthState = {
  user: User | null;
  loading: boolean;
  /** Inner Chamber membership: the server's verdict or RevenueCat's on this device. */
  isPremium: boolean;
  providers: Providers;
  register: (email: string, password: string, display_name: string, consent: Consent) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  resetPassword: (email: string, code: string, newPassword: string) => Promise<void>;
  changePassword: (currentPassword: string | null, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  logoutEverywhere: () => Promise<void>;
  setUser: (u: User) => void;
  refresh: () => Promise<void>;
  refreshPremium: () => Promise<void>;
};

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [deviceEntitled, setDeviceEntitled] = useState(false);
  const [providers, setProviders] = useState<Providers>({ google: false, password_reset: false });

  const clearLocal = useCallback(async () => {
    setAuthToken(null);
    await storage.secureRemove(TOKEN_KEY);
    await storage.removeItem(USER_CACHE_KEY);
    setUserState(null);
    setDeviceEntitled(false);
    // The phone kept reminding someone who had signed out, by the names of
    // their lineages. Signing in again puts the saved reminder back.
    setLineageNudges([]);
    await cancelDailyReminder();
    await purchases.forget();
    await googleSignOut();
  }, []);

  const startSession = useCallback(async (res: SessionResponse) => {
    setAuthToken(res.session_token);
    await storage.secureSet(TOKEN_KEY, res.session_token);
    await storage.setItem(USER_CACHE_KEY, JSON.stringify(res.user));
    setUserState(res.user);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await apiFetch<{ user: User }>("/auth/me", { beforeAuthReady: true });
      setUserState(res.user);
      await storage.setItem(USER_CACHE_KEY, JSON.stringify(res.user));
    } catch (e: any) {
      // Only a rejected session signs you out; a flaky network should not.
      if (e?.status === 401) {
        await clearLocal();
        return;
      }
      const cached = await storage.getItem<string>(USER_CACHE_KEY, "");
      if (cached) {
        try {
          setUserState((u) => u ?? (JSON.parse(cached) as User));
        } catch {
          // A corrupt cache is the same as none.
        }
      }
    }
  }, [clearLocal]);

  // A session ended from another device used to leave every screen saying
  // "Invalid session" with a Try again button that could never work.
  useEffect(() => {
    setOnSessionEnded(() => {
      clearLocal();
    });
    return () => setOnSessionEnded(() => {});
  }, [clearLocal]);

  // Bootstrap: restore the saved session.
  useEffect(() => {
    (async () => {
      try {
        const token = await storage.secureGet<string>(TOKEN_KEY, "");
        if (token) {
          setAuthToken(token);
          await refresh();
        }
      } catch {
        // stay logged out
      } finally {
        setAuthReady();
        setLoading(false);
      }
    })();
    apiFetch<Providers>("/auth/providers", { beforeAuthReady: true })
      .then(setProviders)
      .catch(() => {});
  }, [refresh]);

  // A reminder saved on the account comes back on a new phone or after a
  // reinstall. Scheduling never asks for permission; without it this no-ops.
  const remEnabled = user?.reminder_enabled;
  const remHour = user?.reminder_hour;
  const remMinute = user?.reminder_minute;
  useEffect(() => {
    if (remEnabled && remHour !== undefined) {
      restoreReminder(remHour, remMinute ?? 0).catch(() => {});
    }
  }, [remEnabled, remHour, remMinute]);

  // Tie RevenueCat to the signed-in account and follow entitlement changes.
  const userId = user?.user_id;
  useEffect(() => {
    if (!userId) return;
    let unsubscribe = () => {};
    (async () => {
      await purchases.identify(userId);
      setDeviceEntitled(await purchases.hasActiveEntitlement());
      unsubscribe = purchases.onEntitlementChange(setDeviceEntitled);
    })();
    return () => unsubscribe();
  }, [userId]);

  const register = useCallback(
    async (email: string, password: string, display_name: string, consent: Consent) => {
      await startSession(
        await apiFetch<SessionResponse>("/auth/register", {
          method: "POST",
          body: { email, password, display_name, consent: consentBody(consent) },
        })
      );
      track("signup", { method: "email" });
    },
    [startSession]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiFetch<SessionResponse>("/auth/login", { method: "POST", body: { email, password } });
      // Breaths taken on the welcome page before signing in count as today.
      if (res.user.onboarded) {
        setAuthToken(res.session_token);
        await claimGuestPractice();
      }
      await startSession(res);
    },
    [startSession]
  );

  const signInWithGoogle = useCallback(async () => {
    const idToken = await getGoogleIdToken();
    if (!idToken) return;
    await startSession(await apiFetch<SessionResponse>("/auth/google", { method: "POST", body: { id_token: idToken } }));
  }, [startSession]);

  const requestPasswordReset = useCallback(async (email: string) => {
    await apiFetch("/auth/password/forgot", { method: "POST", body: { email } });
  }, []);

  const resetPassword = useCallback(
    async (email: string, code: string, newPassword: string) => {
      await startSession(
        await apiFetch<SessionResponse>("/auth/password/reset", {
          method: "POST",
          body: { email, code, new_password: newPassword },
        })
      );
    },
    [startSession]
  );

  const changePassword = useCallback(async (currentPassword: string | null, newPassword: string) => {
    const res = await apiFetch<{ user: User }>("/auth/password", {
      method: "POST",
      body: { current_password: currentPassword, new_password: newPassword },
    });
    setUserState(res.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // The local session is cleared regardless.
    }
    await clearLocal();
  }, [clearLocal]);

  const logoutEverywhere = useCallback(async () => {
    await apiFetch("/auth/logout-all", { method: "POST" });
    await clearLocal();
  }, [clearLocal]);

  const refreshPremium = useCallback(async () => {
    setDeviceEntitled(await purchases.hasActiveEntitlement());
    try {
      setUserState(await purchases.syncWithServer<User>());
    } catch {
      // Server sync is best effort; the device entitlement already applies.
    }
  }, []);

  const setUser = useCallback((u: User) => {
    setUserState(u);
    storage.setItem(USER_CACHE_KEY, JSON.stringify(u)).catch(() => {});
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      isPremium: !!user?.is_premium || deviceEntitled,
      providers: { ...providers, google: providers.google && nativeGoogleAvailable() },
      register,
      login,
      signInWithGoogle,
      requestPasswordReset,
      resetPassword,
      changePassword,
      logout,
      logoutEverywhere,
      setUser,
      refresh,
      refreshPremium,
    }),
    [
      user,
      loading,
      deviceEntitled,
      providers,
      register,
      login,
      signInWithGoogle,
      requestPasswordReset,
      resetPassword,
      changePassword,
      logout,
      logoutEverywhere,
      setUser,
      refresh,
      refreshPremium,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
