export type Person = { user_id: string; display_name: string | null; picture?: string | null };

export type Progress = {
  started_at: string;
  days_practised: number;
  days_since_start: number;
  percent: number;
  checked_in_today: boolean;
};

/** Nobody but the author sees a lineage until it is "approved". */
export type ReviewState = "pending" | "approved" | "changes" | "declined";

export type Lineage = {
  lineage_id: string;
  author_id: string;
  author: Person;
  title: string;
  chinese: string;
  summary: string;
  method: string;
  /** Who should leave it out, or ask a doctor first. Empty on ones written before this was asked. */
  avoid_if: string;
  /** When to stop. */
  cautions: string;
  origin: string;
  horizon_days: number;
  daily_minutes: number;
  based_on_practice_id: string | null;
  parent_id: string | null;
  created_at: string;
  practitioners: number;
  note_count: number;
  branch_count: number;
  my_progress: Progress | null;
  is_author: boolean;
  review_status: ReviewState;
  revision: number;
  /** Only the author and a moderator get these. */
  review_note?: string;
  declared_risks?: string[];
};

export type LineageNote = {
  note_id: string;
  kind: "observation" | "adjustment" | "caution" | "question";
  body: string;
  day: number | null;
  created_at: string;
  author: Person;
  user_id: string;
  /** Written by whoever recorded the lineage: the closest thing it has to a teacher. */
  from_author?: boolean;
  /** A note that changes the method waits for a check; its author still sees it. */
  review_status?: ReviewState;
};

export type LineagePreview = {
  lineage_id: string;
  title: string;
  chinese: string;
  summary: string;
  horizon_days: number;
  daily_minutes: number;
  author_name: string | null;
  practitioners: number;
  carried_recently: number;
};

export type LineageActivity = {
  /** Approved once and since taken back: whoever carries it should stop. */
  taken_down: boolean;
  /** For the author: where the safety check stands. */
  review: { status: ReviewState; note: string } | null;
  lineage_id: string;
  title: string;
  chinese: string;
  carried_recently: number;
  recent_names: string[];
  new_notes: number;
  latest_note: {
    author: string | null;
    from_author: boolean;
    kind: LineageNote["kind"];
    body: string;
    created_at: string;
  } | null;
  checked_in_today: boolean;
};

export type Carrier = Person & Progress;

export type LineageDetail = {
  lineage: Lineage & {
    parent: { lineage_id: string; title: string; chinese?: string } | null;
    practice: { practice_id: string; title: string } | null;
  };
  branches: Lineage[];
  notes: LineageNote[];
  carriers: Carrier[];
};

export function horizonLabel(days: number): string {
  if (days >= 365) {
    const years = Math.round((days / 365) * 10) / 10;
    return `${years} ${years === 1 ? "year" : "years"}`;
  }
  if (days >= 60) return `${Math.round(days / 30)} months`;
  return `${days} ${days === 1 ? "day" : "days"}`;
}

/** What the author is asked about. The keys match RISKS in backend/review.py. */
export const RISKS: { key: string; label: string }[] = [
  { key: "breath_hold", label: "Holding the breath, or fast breathing" },
  { key: "fasting", label: "Fasting or eating much less" },
  { key: "swallowed", label: "Anything swallowed" },
  { key: "heat_cold", label: "Strong heat or cold" },
  { key: "long_still", label: "Over 30 minutes without moving" },
  { key: "strain", label: "Balance, head-down or deep bending" },
  { key: "less_sleep", label: "Sleeping less" },
];

export const NOTE_KINDS: { key: LineageNote["kind"]; label: string }[] = [
  { key: "observation", label: "Observation" },
  { key: "adjustment", label: "Adjustment" },
  { key: "caution", label: "Caution" },
  { key: "question", label: "Question" },
];
