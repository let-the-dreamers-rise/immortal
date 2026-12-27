import { useCallback, useRef, useState } from "react";
import { Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CaretRight, GearSix, ChatCircle, MapPin, CalendarBlank } from "@/src/components/icons";
import * as Location from "expo-location";

import { Avatar, Button, EmptyState, ErrorState, Loading, Txt } from "@/src/components/ui";
import { apiFetch, errorMessage } from "@/src/api/client";
import { MoreMenu } from "@/src/safety/MoreMenu";
import { notify } from "@/src/utils/feedback";
import { shortDate } from "@/src/utils/format";
import { useLoadOnView } from "@/src/utils/layout";
import { Landscape } from "@/src/scenery/Landscape";
import { useAuth } from "@/src/context/AuthContext";
import { colors, fonts, radius, spacing } from "@/src/theme";
import { LineagesPanel } from "@/src/lineages/LineagesPanel";

type Stats = {
  growth: { glyph: string; label: string; days: number };
  total_days: number;
  total_logs: number;
  stages_completed: number;
  stages_total: number;
};

type Practitioner = {
  user_id: string;
  display_name: string;
  picture?: string | null;
  intention?: string | null;
  growth: { glyph: string; label: string; days: number };
  last_practised: string | null;
  is_following: boolean;
};

type FeedLog = {
  log_id: string;
  body: string;
  nothing_happened: boolean;
  created_at: string;
  author: { user_id: string; display_name: string; picture?: string | null };
  practice_titles: string[];
  comment_count: number;
};

type Meetup = {
  meetup_id: string;
  title: string;
  tradition: string;
  location_name: string;
  city: string;
  starts_at: string;
  attendees: number;
  is_rsvped: boolean;
  is_host: boolean;
  distance_km: number | null;
};

type TabKey = "lineages" | "practitioners" | "feed" | "meetups";

export default function CommunityScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [chosen, setTab] = useState<TabKey>("lineages");
  const [reloadKey, setReloadKey] = useState(0);
  const [stats, setStats] = useState<Stats | null>(null);
  const [people, setPeople] = useState<Practitioner[]>([]);
  const [feed, setFeed] = useState<FeedLog[]>([]);
  const [meetups, setMeetups] = useState<Meetup[]>([]);
  const coords = useRef<{ lat: number; lng: number } | null>(null);
  const [nearby, setNearby] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const tabs: { key: TabKey; label: string }[] = [
    { key: "lineages", label: "Lineages" },
    ...(people.length ? [{ key: "practitioners" as const, label: "People" }] : []),
    ...(feed.length ? [{ key: "feed" as const, label: "Logs" }] : []),
    ...(meetups.length ? [{ key: "meetups" as const, label: "Meetups" }] : []),
  ];
  // The chosen tab can empty out, for example after blocking its only author.
  const tab = tabs.some((t) => t.key === chosen) ? chosen : "lineages";

  const loadMeetups = useCallback(async (c: { lat: number; lng: number } | null) => {
    const qs = c ? `?lat=${c.lat}&lng=${c.lng}` : "";
    const res = await apiFetch<{ meetups: Meetup[] }>(`/meetups${qs}`);
    setMeetups(res.meetups);
  }, []);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [s, p, f] = await Promise.all([
        apiFetch<{ stats: Stats }>("/stats/me"),
        apiFetch<{ practitioners: Practitioner[] }>("/community/practitioners"),
        apiFetch<{ logs: FeedLog[] }>("/logs/feed"),
        loadMeetups(coords.current),
      ]);
      setStats(s.stats);
      setPeople(p.practitioners);
      setFeed(f.logs);
      setReloadKey((k) => k + 1);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [loadMeetups]);

  const findNearby = async () => {
    try {
      const { status, canAskAgain } = await Location.getForegroundPermissionsAsync();
      let granted = status === "granted";
      if (!granted && canAskAgain) {
        const req = await Location.requestForegroundPermissionsAsync();
        granted = req.status === "granted";
      }
      if (!granted) {
        notify("Location is off", Platform.OS === "web"
          ? "Allow location for this site in your browser to sort circles by distance."
          : "Allow location for Immortal in your phone's settings to sort circles by distance.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
      const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      coords.current = c;
      setNearby(true);
      await loadMeetups(c);
    } catch {
      notify("Could not find your location", "Try again in a moment, or browse every circle below.");
    }
  };

  // Wait for the session token to be restored before fetching: gated requests
  // sent during bootstrap 401 and would pin empty practitioner/feed lists.
  useLoadOnView(useCallback(() => { if (!authLoading) load(); }, [authLoading, load]));

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const dropAuthor = (authorId: string) => {
    setFeed((prev) => prev.filter((x) => x.author.user_id !== authorId));
    setPeople((prev) => prev.filter((x) => x.user_id !== authorId));
  };

  const toggleFollow = async (p: Practitioner) => {
    setPeople((prev) => prev.map((x) => (x.user_id === p.user_id ? { ...x, is_following: !x.is_following } : x)));
    try {
      await apiFetch(`/community/users/${p.user_id}/follow`, { method: p.is_following ? "DELETE" : "POST" });
    } catch {
      load();
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Txt variant="title" style={{ fontSize: 22 }}>Community</Txt>
        <Pressable accessibilityRole="button" accessibilityLabel="Settings" testID="community-settings-button" onPress={() => router.push("/settings")} hitSlop={12}>
          <GearSix size={24} color={colors.onSurfaceSecondary} weight="regular" />
        </Pressable>
      </View>

      {loading ? (
        <Loading />
      ) : error && !stats ? (
        <ErrorState message={error} onRetry={() => { setLoading(true); load(); }} />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brandPrimary} />}
        >
          {/* Profile banner */}
          <View style={styles.banner}>
            <Landscape scene="day" veil={0.2} fadeTo={colors.surfaceSecondary} position={{ top: "75%", left: 0 }} />
            <View style={styles.bannerContent}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
                <Avatar name={user?.display_name} uri={user?.picture} size={56} />
                <View style={{ flex: 1 }}>
                  <Txt variant="title" style={{ fontSize: 22 }}>{user?.display_name}</Txt>
                  <View style={styles.standingRow}>
                    <Txt variant="caption" color={colors.onSurfaceSecondary}>
                      {stats?.growth?.glyph} {stats?.growth?.label?.toUpperCase()}
                    </Txt>
                  </View>
                </View>
              </View>
              <View style={styles.statRow}>
                <Stat value={stats?.growth?.days ?? 0} label="Days of practice" />
                <Stat value={stats?.total_logs ?? 0} label="Reflections" />
                <Stat value={`${stats?.stages_completed ?? 0}/${stats?.stages_total ?? 4}`} label="Stages" />
              </View>
            </View>
          </View>

          {/* A tab appears once there is something in it. Three empty rooms
              made a new community look abandoned; the ways to begin one are
              offered under the lineages instead. */}
          {tabs.length > 1 ? (
            <View style={styles.segment}>
              {tabs.map((t) => (
                <SegBtn key={t.key} label={t.label} active={tab === t.key} onPress={() => setTab(t.key)} testID={`community-tab-${t.key}`} />
              ))}
            </View>
          ) : null}

          {tab === "lineages" ? (
            <>
              <LineagesPanel reloadKey={reloadKey} />
              {feed.length === 0 || meetups.length === 0 ? (
                <View style={styles.begin} testID="community-begin">
                  <Txt variant="caption" color={colors.brandSecondary}>OR BEGIN SOMETHING</Txt>
                  {feed.length === 0 ? (
                    <BeginRow title="Share a reflection" body="Write one in your journal and make it public. Others can reply." onPress={() => router.push("/log/new")} testID="begin-reflection" />
                  ) : null}
                  {meetups.length === 0 ? (
                    <BeginRow title="Host a practice circle" body="Pick a park and an hour, and practise with whoever comes." onPress={() => router.push("/meetup/new")} testID="begin-circle" />
                  ) : null}
                </View>
              ) : null}
            </>
          ) : tab === "practitioners" ? (
            people.length === 0 ? (
              <EmptyStateBlock title="No fellow travelers yet" body="As others join and begin their path, you'll find them here." />
            ) : (
              <View style={{ paddingHorizontal: spacing.xl }}>
                {people.map((p) => (
                  <Pressable
                    key={p.user_id}
                    testID={`practitioner-${p.user_id}`}
                    style={styles.personRow}
                    onPress={() => router.push(`/user/${p.user_id}`)}
                  >
                    <Avatar name={p.display_name} uri={p.picture} size={44} />
                    <View style={{ flex: 1, marginLeft: spacing.md }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                        <Txt variant="label">{p.display_name}</Txt>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", marginTop: 2 }}>
                        <Txt variant="caption" color={colors.muted}>
                          {p.growth?.glyph} {p.growth?.label}
                          {p.last_practised ? ` · last practised ${shortDate(`${p.last_practised}T12:00:00`)}` : ""}
                        </Txt>
                      </View>
                    </View>
                    <Button
                      label={p.is_following ? "Following" : "Follow"}
                      variant={p.is_following ? "secondary" : "primary"}
                      small
                      onPress={() => toggleFollow(p)}
                      testID={`follow-${p.user_id}`}
                    />
                  </Pressable>
                ))}
              </View>
            )
          ) : tab === "feed" ? (
            feed.length === 0 ? (
              <EmptyStateBlock title="The community is resting" body="Share a reflection publicly from your journal to start the conversation." />
            ) : (
              <View style={{ paddingHorizontal: spacing.xl }}>
                {feed.map((l, i) => (
                  <View key={l.log_id}>
                    {i > 0 && <View style={styles.feedDivider} />}
                    <Pressable style={styles.feedItem} onPress={() => router.push(`/log/${l.log_id}`)} testID={`feed-log-${l.log_id}`}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                        <Avatar name={l.author.display_name} uri={l.author.picture} size={32} />
                        <Txt variant="label" style={{ flex: 1 }}>{l.author.display_name}</Txt>
                        {l.author.user_id !== user?.user_id ? (
                          <MoreMenu
                            kind="log"
                            targetId={l.log_id}
                            authorId={l.author.user_id}
                            authorName={l.author.display_name}
                            onBlocked={() => dropAuthor(l.author.user_id)}
                          />
                        ) : null}
                      </View>
                      <Txt variant="body" style={{ marginTop: spacing.sm }}>
                        {l.nothing_happened && !l.body ? "Nothing happened today — and that is part of it." : l.body}
                      </Txt>
                      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.sm }}>
                        {l.practice_titles.length > 0 ? (
                          <Txt variant="caption" color={colors.brandPrimary} style={{ flex: 1 }}>
                            {l.practice_titles.join(" · ")}
                          </Txt>
                        ) : <View style={{ flex: 1 }} />}
                        <View style={{ flexDirection: "row", alignItems: "center" }}>
                          <ChatCircle size={14} color={colors.muted} weight="regular" />
                          <Txt variant="caption" style={{ marginLeft: 4 }}>
                            {l.comment_count} {l.comment_count === 1 ? "reply" : "replies"}
                          </Txt>
                        </View>
                      </View>
                    </Pressable>
                  </View>
                ))}
              </View>
            )
          ) : (
            <View style={{ paddingHorizontal: spacing.xl }}>
              <View style={styles.meetupActions}>
                <Button label="Host a circle" onPress={() => router.push("/meetup/new")} testID="meetup-host-button" style={{ flex: 1 }} />
                {!nearby ? (
                  <Button label="Near me" variant="secondary" small onPress={findNearby} testID="meetup-nearby-button" />
                ) : null}
              </View>
              <Txt variant="caption" style={{ marginTop: spacing.md, marginBottom: spacing.md }}>
                Public places only. Meet fellow practitioners in the real world.
              </Txt>
              {meetups.length === 0 ? (
                <EmptyStateBlock title="No circles scheduled" body="Be the first to host a practice circle in your area." />
              ) : (
                meetups.map((m) => (
                  <Pressable key={m.meetup_id} style={styles.meetupCard} onPress={() => router.push(`/meetup/${m.meetup_id}`)} testID={`meetup-${m.meetup_id}`}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <Txt variant="caption" color={colors.brandPrimary}>{m.tradition.toUpperCase()}</Txt>
                      {m.is_rsvped ? <Txt variant="caption" color={colors.success}>GOING</Txt> : null}
                    </View>
                    <Txt variant="title" style={{ fontSize: 19, marginTop: 2 }}>{m.title}</Txt>
                    <View style={styles.meetupMeta}>
                      <CalendarBlank size={13} color={colors.muted} weight="regular" />
                      <Txt variant="caption" style={{ marginLeft: 4 }}>{formatMeetupDate(m.starts_at)}</Txt>
                    </View>
                    <View style={styles.meetupMeta}>
                      <MapPin size={13} color={colors.muted} weight="regular" />
                      <Txt variant="caption" style={{ marginLeft: 4, flex: 1 }} numberOfLines={1}>
                        {m.location_name}, {m.city}{m.distance_km != null ? ` · ${m.distance_km} km` : ""}
                      </Txt>
                    </View>
                    <Txt variant="caption" style={{ marginTop: spacing.sm }}>{m.attendees} going</Txt>
                  </Pressable>
                ))
              )}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

function formatMeetupDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) +
    " · " + d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <View style={{ alignItems: "flex-start" }}>
      <Txt style={{ fontFamily: fonts.displayBold, fontSize: 26, lineHeight: 32, color: colors.onSurface }}>{value}</Txt>
      <Txt variant="caption" color={colors.onSurfaceSecondary}>{label.toUpperCase()}</Txt>
    </View>
  );
}

function SegBtn({ label, active, onPress, testID }: { label: string; active: boolean; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} onPress={onPress} style={[styles.segBtn, active && styles.segBtnActive]}>
      <Txt variant="label" color={active ? colors.onSurface : colors.muted}>{label}</Txt>
    </Pressable>
  );
}

function BeginRow({ title, body, onPress, testID }: { title: string; body: string; onPress: () => void; testID: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.beginRow} testID={testID}>
      <View style={{ flex: 1 }}>
        <Txt variant="label">{title}</Txt>
        <Txt variant="bodySm" color={colors.muted} style={{ marginTop: 2 }}>{body}</Txt>
      </View>
      <CaretRight size={16} color={colors.brandSecondary} />
    </Pressable>
  );
}

function EmptyStateBlock({ title, body }: { title: string; body: string }) {
  return (
    <View style={{ paddingVertical: spacing.xxxl }}>
      <EmptyState title={title} body={body} />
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
    paddingBottom: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  banner: { margin: spacing.xl, borderRadius: radius.lg, overflow: "hidden", minHeight: 180 },
  bannerContent: { padding: spacing.lg, justifyContent: "flex-end", flex: 1 },
  begin: { marginHorizontal: spacing.xl, marginTop: spacing.lg },
  beginRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  standingRow: { flexDirection: "row", alignItems: "center", marginTop: 2 },
  statRow: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.lg },
  milestones: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: spacing.xl, gap: spacing.sm },
  milestone: {
    flex: 1,
    alignItems: "center",
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segment: {
    flexDirection: "row",
    marginHorizontal: spacing.xl,
    marginTop: spacing.xl,
    marginBottom: spacing.md,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.pill,
    padding: 4,
  },
  segBtn: { flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: radius.pill },
  segBtnActive: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  personRow: { flexDirection: "row", alignItems: "center", paddingVertical: spacing.md },
  feedItem: { paddingVertical: spacing.md },
  feedDivider: { height: 1, backgroundColor: colors.divider },
  meetupActions: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  meetupCard: {
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  meetupMeta: { flexDirection: "row", alignItems: "center", marginTop: spacing.xs },
});
