export type CourseDay = {
  day: number;
  week: number;
  title: string;
  notice: string;
  light: boolean;
  minutes: number;
  week_title: string;
  week_hanzi: string;
  done_on?: string | null;
};

export type CourseProgress = {
  started: boolean;
  finished: boolean;
  paused: boolean;
  days_done: number;
  total_days: number;
  week: number;
  total_weeks: number;
  done_today: boolean;
  /** The day that is waiting, or null when all of them are done. */
  next: CourseDay | null;
  welcome_back: string | null;
};

export type CourseWeek = {
  week: number;
  title: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  about: string;
  classic: { zh: string; en: string; source: string };
  days: CourseDay[];
};

/** The day number in a session id like "course-12", or null for a library practice. */
export function courseDayOf(id: string | undefined): number | null {
  const m = /^course-(\d+)$/.exec(id ?? "");
  return m ? Number(m[1]) : null;
}
