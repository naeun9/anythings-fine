// 날짜는 모두 한국 시간 기준 "2027-01-09" 문자열로 다룬다.
const DAY = 864e5;
const kst = (ms: number) => new Date(ms + 9 * 36e5);
const utc = (iso: string) => new Date(iso + "T00:00:00Z");

export const WEEK = ["월", "화", "수", "목", "금", "토", "일"];

export const today = (now = Date.now()) => kst(now).toISOString().slice(0, 10);
export const hourNow = (now = Date.now()) => kst(now).getUTCHours();
export const addDays = (iso: string, n: number) => new Date(+utc(iso) + n * DAY).toISOString().slice(0, 10);
export const weekday = (iso: string) => (utc(iso).getUTCDay() + 6) % 7;
export const month = (iso: string) => +iso.slice(5, 7);
export const date = (iso: string) => +iso.slice(8, 10);
export const isDate = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(+utc(v)) && utc(v).toISOString().startsWith(v);

/** 고른 날짜와 시간을 마감 시각으로 */
export const dueAt = (iso: string, hour: number) => new Date(`${iso}T${String(hour).padStart(2, "0")}:00:00+09:00`).toISOString();

/** 오른쪽 위 칩에 쓰는 말. 1시간 전부터는 남은 분으로 바뀐다. */
export function dueLabel(due: string, now = Date.now()) {
  const left = +new Date(due) - now;
  if (left <= 0) return "마감";
  if (left <= 36e5) return `${Math.ceil(left / 6e4)}분 남음`;
  const iso = today(+new Date(due));
  const day = iso === today(now) ? "오늘" : `${month(iso)}/${date(iso)}`;
  return `${day} ${hourNow(+new Date(due))}시 마감`;
}
