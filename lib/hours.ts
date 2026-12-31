// 가게 설명 속 영업시간을 읽는다. "월~금 11:00~15:00·17:00~21:30, 토 11:00~20:00", "화요일 정기휴무"

const DAYS = "월화수목금토일";
type Span = [open: number, close: number];
/** 요일(월 0)마다 여는 시간. 모르면 null, 쉬는 날이면 빈 배열 */
export type Hours = (Span[] | null)[];

const D = `[${DAYS}](?:요일)?`;
const CLOCK = String.raw`(?:오전|오후|저녁|밤|낮)?\s*\d{1,2}(?::\d{2}|시(?:\s*반|\s*\d{2}분)?)`;
const TOKEN = new RegExp(
  [
    String.raw`(?<span>(?:익일\s*)?${CLOCK})\s*(?:[~∼–-]|부터)\s*(?<end>(?:익일\s*)?${CLOCK})`,
    String.raw`(?<range>${D})\s*(?:[~∼–-]|부터)\s*(?<last>${D})(?:까지)?(?![가-힣])`,
    String.raw`(?<list>${D}(?:\s*[·,/]\s*${D})*)(?=\s*(?:\d|휴무|정기|은|만|방문|오전|오후))`,
    String.raw`(?<word>매일|평일|주말)`,
    String.raw`(?<shut>휴무)`,
    String.raw`(?<rest>브레이크\s*타임(?!\s*없))`,
  ].join("|"),
  "g",
);

function clock(text: string) {
  const [, half, h, m] = text.match(/(오전|오후|저녁|밤|낮)?\s*(\d{1,2})(?::(\d{2})|시\s*(?:반|\d{2}분)?)/)!;
  let hour = +h;
  if (half && half !== "오전" && hour < 12) hour += 12;
  if (/익일/.test(text)) hour += 24;
  return hour + (m ? +m / 60 : /반/.test(text) ? 0.5 : 0);
}
const dayRange = (a: string, b: string) => {
  const out = [];
  for (let i = DAYS.indexOf(a[0]); ; i = (i + 1) % 7) {
    out.push(i);
    if (i === DAYS.indexOf(b[0])) return out;
  }
};
const cut = (spans: Span[], [from, to]: Span): Span[] =>
  spans.flatMap(([a, b]): Span[] => (to <= a || from >= b ? [[a, b]] : ([[a, from], [to, b]] as Span[]).filter(([x, y]) => y - x > 0.01)));

export function readHours(note: string): Hours {
  const open: (Span[] | null)[] = Array(7).fill(null);
  const shut = new Set<number>();
  const breaks: { days: number[]; span: Span }[] = [];
  const all = [0, 1, 2, 3, 4, 5, 6];
  let days = all;
  let named = false;
  let resting = false;
  let end = 0;

  for (const m of note.matchAll(TOKEN)) {
    const g = m.groups!;
    if (m.index > end + 40) {
      days = all;
      resting = false;
    }
    end = m.index + m[0].length;
    if (g.span) {
      const span: Span = [clock(g.span), clock(g.end)];
      if (span[1] <= span[0]) span[1] += span[1] + 12 > span[0] && span[1] <= 12 && span[0] < 12 ? 12 : 24;
      // "15:00~17:00 브레이크타임"처럼 뒤에 쓰기도 한다
      const after = /^[^\d,./(]{0,3}브레이크/.test(note.slice(end));
      if (resting || after) breaks.push({ days, span });
      else {
        for (const d of days) open[d] = [...(open[d] ?? []), span];
      }
    } else if (g.range) {
      days = dayRange(g.range, g.last);
      named = true;
      resting = false;
    } else if (g.list) {
      const picked = [...new Set([...g.list.matchAll(new RegExp(D, "g"))].map((x) => DAYS.indexOf(x[0][0])))];
      // 휴무 앞의 "월·화"는 이틀, 시간 앞의 "월·금"은 월요일부터 금요일까지다
      const closing = /^\s*(?:에?\s*|은\s*|정기\s*)*휴무|^[^.]{0,8}(?:피해|불가)/.test(note.slice(end));
      days = !closing && picked.length === 2 && /·/.test(g.list) ? dayRange(DAYS[picked[0]], DAYS[picked[1]]) : picked;
      if (!closing) named = true;
      else picked.forEach((d) => shut.add(d));
      resting = false;
    } else if (g.word) {
      days = g.word === "평일" ? [0, 1, 2, 3, 4] : g.word === "주말" ? [5, 6] : all;
      if (g.word !== "매일" && !resting) named = true;
      // "평일만 운영", "주말 방문은 불가"
      if (/^[^.]{0,30}만 운영/.test(note.slice(end)) && g.word === "평일") [5, 6].forEach((d) => shut.add(d));
    } else if (g.rest) {
      resting = true;
    }
  }
  // "월~토 11:00~20:00"처럼 거의 다 밝혔으면 빠진 요일은 쉬는 날로 본다
  const known = open.filter(Boolean).length >= 5;
  for (const { days: ds, span } of breaks) for (const d of ds) if (open[d]) open[d] = cut(open[d]!, span);
  return open.map((spans, d) => (shut.has(d) ? [] : (spans ?? (known && named ? [] : null))));
}

/** 그 시간에 가서 length시간 있을 수 있는지. 영업시간을 모르면 null */
export function isOpen(hours: Hours, day: number, from: number, length: number): boolean | null {
  const spans = hours[day];
  return spans && spans.some(([a, b]) => a <= from && b >= from + length);
}
