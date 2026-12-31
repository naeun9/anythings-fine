import type { Result } from "./decide";
import { addDays, dueAt, isDate, today } from "./time";

export const AREAS = ["강남", "용산", "마포", "성수, 왕십리"] as const;
export const KINDS = ["한식", "중식", "일식", "양식"] as const;
/** 1인 예산(만 원). 0은 상관없음 */
export const BUDGETS = [0, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 7, 10];
export const OPEN = 11;
export const CLOSE = 21;
export const MAX_DAYS = 5;
export const MIN_PEOPLE = 2;
export const MAX_PEOPLE = 10;
/** 몇 달 뒤까지 고를 수 있는지 */
export const MONTHS_AHEAD = 6;

export type NewRoom = {
  name: string;
  area: string;
  people: number;
  days: string[];
  from: number;
  to: number;
  due: string;
};

/** 화면에 내려보내는 방. 친구들이 쓴 답은 담지 않는다. */
export type Room = NewRoom & { id: string; answered: number; closed: boolean; result: Result | null };

export type Answer = {
  name: string;
  /** 되는 시간. "2027-01-09T18" */
  free: string[];
  kinds: string[];
  budget: number;
  note: string;
  /** 참고할 것에서 읽어낸 말 중 본인이 취소한 것 */
  dropped: string[];
};

/** GenRank에 중식, 일식, 양식 질문이 없는 지역은 한식만 고를 수 있다. */
export const kindsIn = (area: string): string[] => (area === "마포" ? ["한식"] : [...KINDS]);

export const slot = (day: string, hour: number) => `${day}T${hour}`;
export const hoursOf = (room: Pick<Room, "from" | "to">) =>
  Array.from({ length: room.to - room.from + 1 }, (_, i) => room.from + i);

export const isDone = (room: Room) => room.answered >= room.people;
/** 휴대폰 시계는 틀릴 수 있어 서버에서만 계산해 room.closed로 내려보낸다. */
export const isClosed = (room: Pick<Room, "answered" | "people" | "due">, now = Date.now()) =>
  room.answered >= room.people || now >= +new Date(room.due);

const int = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
/** 저장할 수 없거나 화면을 망가뜨리는 글자(제어 문자, 반쪽 이모지, 글 방향을 바꾸는 문자)를 뺀다. */
const text = (v: unknown, max: number) =>
  typeof v === "string"
    ? [...v.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]|\p{Surrogate}/gu, "").trim()].slice(0, max).join("").trim()
    : "";
/** 이름처럼 한 줄로 쓰는 글. 눈에 보이는 글자가 없으면 빈 글로 본다. */
export function nameText(v: unknown, max: number) {
  const name = text(typeof v === "string" ? v.replace(/\s+/g, " ") : v, max);
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(name.replace(/[\u115f\u1160\u3164\uffa0]/g, "")) ? name : "";
}
/** 같은 이름인지 볼 때 쓰는 모양 */
export const sameName = (name: string) => name.normalize("NFC").toLowerCase();
const record = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

export function readNewRoom(input: unknown, now = Date.now()): NewRoom | null {
  const v = record(input);
  const { area, people, from, to } = v;
  if (!(AREAS as readonly unknown[]).includes(area)) return null;
  if (!int(people, MIN_PEOPLE, MAX_PEOPLE) || !int(from, OPEN, CLOSE - 1) || !int(to, from + 1, CLOSE)) return null;
  if (!Array.isArray(v.days) || !v.days.every(isDate)) return null;
  const days = [...new Set(v.days as string[])].sort();
  const now0 = today(now);
  if (!days.length || days.length > MAX_DAYS || days[0] <= now0 || days[days.length - 1] > addDays(now0, 31 * (MONTHS_AHEAD + 1))) return null;
  if (!isDate(v.dueDay) || !int(v.dueHour, 9, 23)) return null;
  const due = dueAt(v.dueDay, v.dueHour);
  // 마감은 지금보다 뒤, 첫 날짜 후보보다 하루 이상 앞
  if (+new Date(due) <= now || v.dueDay >= days[0]) return null;
  return { name: nameText(v.name, 12) || "아무거나", area: area as string, people, days, from, to, due };
}

export function readAnswer(input: unknown, room: Room): Answer | null {
  const v = record(input);
  const name = nameText(v.name, 8);
  const all = new Set(room.days.flatMap((d) => hoursOf(room).map((h) => slot(d, h))));
  const free = Array.isArray(v.free) ? [...new Set(v.free)].filter((s): s is string => all.has(s as string)) : [];
  if (!name || !free.length) return null;
  const allowed = kindsIn(room.area);
  const picked = Array.isArray(v.kinds) ? v.kinds : [];
  return {
    name,
    free,
    kinds: allowed.filter((k) => picked.includes(k)),
    budget: BUDGETS.includes(v.budget as number) ? (v.budget as number) : 0,
    note: text(v.note, 80),
    dropped: Array.isArray(v.dropped) ? v.dropped.slice(0, 20).map((d) => text(d, 20)).filter(Boolean) : [],
  };
}

export const isRoomId = (v: string) => /^[a-km-z2-9]{8}$/.test(v);
export const isDevice = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{32}$/.test(v);

/** 헷갈리는 글자(0, 1, l)를 뺀 8자리 방 주소 */
export function newRoomId() {
  const letters = "abcdefghijkmnopqrstuvwxyz23456789";
  let id = "";
  while (id.length < 8) {
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      if (b < 231 && id.length < 8) id += letters[b % 33];
    }
  }
  return id;
}

/** 이 기기에 저장해 둔 답을 불러올 때, 모양이 깨진 값은 빈 값으로 바꾼다. */
export function restoreAnswer(input: unknown, room: Room): Answer {
  const v = record(input);
  const all = new Set(room.days.flatMap((d) => hoursOf(room).map((h) => slot(d, h))));
  const words = (list: unknown) => (Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : []);
  return {
    name: typeof v.name === "string" ? v.name : "",
    free: words(v.free).filter((s) => all.has(s)),
    kinds: words(v.kinds).filter((k) => kindsIn(room.area).includes(k)),
    budget: BUDGETS.includes(v.budget as number) ? (v.budget as number) : 0,
    note: typeof v.note === "string" ? v.note : "",
    dropped: words(v.dropped),
  };
}
