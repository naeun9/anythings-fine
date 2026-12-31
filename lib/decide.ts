import { isOpen, readHours } from "./hours";
import { readNote } from "./note";
import type { Place } from "./places";
import { hoursOf, slot, type Answer, type Room } from "./room";
import { weekday } from "./time";

type Span = Pick<Room, "days" | "from" | "to">;

export type Choice = {
  name: string;
  /** 몇 시에 가는지. 19.5는 19시 반 */
  at: number;
  menu: string;
  price: string;
  /** 추천한 AI 회사 */
  ais: string[];
  naverPlaceId: string | null;
  /** GenRank 원본 질문 */
  source: string;
  /** "한식", "카페" */
  kind: string;
  /** 가격을 모르는 메뉴는 price가 빈 글 */
  menus: { item: string; price: string }[];
  /** 그날 여는 시간. 모르면 빈 글 */
  hours: string;
  address: string;
  /** AI 답변에서 이 가게를 설명한 말. 쓸 만한 문장이 없으면 빈 글 */
  words: string;
};

export type Part = "meal" | "cafe";

/** 확정된 약속. 한 번 정하면 저장해 두고 다시 정하지 않는다. */
export type Result = {
  day: string;
  hour: number;
  /** 답한 사람 수와 그 시간에 되는 사람 수 */
  answered: number;
  free: number;
  meal: Choice | null;
  cafe: Choice | null;
  /** 영수증: 동네 밥집 수, 못 먹는 것과 그 때문에 줄어든 수, 다른 조건과 줄어든 수, 남은 수 */
  total: number;
  cuts: string[];
  cutCount: number;
  rules: string[];
  ruleCount: number;
  left: number;
  /** 알레르기가 있는 사람이 있는지 */
  allergy: boolean;
  /** 방장이 넘긴 가게. 넘긴 순서대로 */
  passed: Record<Part, string[]>;
};

const MEAL = 1.5;
const CAFE = 1;
const LAST_CAFE = 21;

// 만나기 좋은 시간 순서. 되는 사람 수가 같을 때만 쓴다.
const NICE = [18, 19, 12, 13, 17, 20, 14, 11, 16, 15, 21];

/** 제일 많이 되는 때. 같으면 한 시간 뒤까지 있을 수 있는 사람이 많은 때, 밥때, 빠른 날 순서로 고른다. */
export function pickTime(room: Span, answers: Answer[]) {
  const people = answers.map((a) => new Set(a.free));
  let best: { day: string; hour: number; free: number; score: number[] } | null = null;
  for (const day of [...room.days].sort()) {
    for (const hour of hoursOf(room)) {
      const here = people.filter((p) => p.has(slot(day, hour)));
      const stay = hour < room.to ? here.filter((p) => p.has(slot(day, hour + 1))).length : here.length;
      const score = [here.length, stay, -NICE.indexOf(hour)];
      const better = !best || score.reduce((sum, s, i) => sum || s - best!.score[i], 0) > 0;
      if (here.length && better) best = { day, hour, free: here.length, score };
    }
  }
  return best;
}


// 재료 이름은 가게 데이터의 음식 갈래로 넓게 뺀다. 요리 이름("마라탕")은 그 요리만 뺀다.
const INGREDIENT: [RegExp, string[]][] = [
  [/^고기$|육류|비건|채식/, ["돼지고기", "소고기", "닭고기", "양고기", "내장"]],
  [/비건/, ["해산물", "날생선", "유제품"]],
  [/날생선|날것|^회$|생선회/, ["날생선"]],
  [/해산물|해물|갑각류|조개|새우|꽃게|대게|^게$|랍스터|^굴$|오징어|낙지|문어|주꾸미|생선|연어|참치|고등어|장어|비린/, ["해산물"]],
  [/돼지|삼겹/, ["돼지고기"]],
  [/소고기|쇠고기|한우/, ["소고기"]],
  [/닭고기|^닭$/, ["닭고기"]],
  [/내장|곱창|막창|대창/, ["내장"]],
  [/양고기/, ["양고기"]],
  [/매운|매콤|맵/, ["매운것"]],
  [/밀가루|글루텐|^밀$/, ["밀가루"]],
  [/유제품|유당|우유|치즈|크림/, ["유제품"]],
];
const groupsOf = (food: string) => INGREDIENT.flatMap(([re, groups]) => (re.test(food) ? groups : []));
const wordsOf = (p: Place) => [p.name, p.note, ...p.prices.map((x) => x.item ?? "")].join(" ");

type Cut = { name: string; hard: boolean; groups: string[] };
function cutsOf(answers: Answer[]): Cut[] {
  const cuts = new Map<string, Cut>();
  const add = (name: string, hard: boolean) => {
    const before = cuts.get(name);
    cuts.set(name, { name, hard: hard || !!before?.hard, groups: groupsOf(name) });
  };
  for (const a of answers) {
    for (const h of readNote(a.note).heard) if (h.cut && !a.dropped.includes(h.name)) add(h.name, h.hard);
    const diet = a.note.match(/비건|채식/)?.[0];
    if (diet && !a.dropped.includes(diet)) add(diet, true);
  }
  // 알레르기를 먼저 보여준다
  return [...cuts.values()].sort((a, b) => +b.hard - +a.hard);
}
/** 이 가게를 빼야 하는지 */
function hits(p: Place, cut: Cut) {
  if (["한식", "중식", "일식", "양식"].includes(cut.name)) return p.cuisines.includes(cut.name);
  return cut.groups.some((g) => p.foods.includes(g)) || wordsOf(p).includes(cut.name);
}

const COMPANY: Record<string, string> = { "naver-ai": "네이버", "google-ai": "구글", google: "구글", openai: "챗GPT", anthropic: "클로드" };
export function companies(ais: string[]) {
  const names = ais.map((id) => {
    const [maker, model] = id.split("/");
    return maker === "serpapi" ? COMPANY[model.split("-").slice(0, 2).join("-")] : COMPANY[maker];
  });
  return ["네이버", "구글", "챗GPT", "클로드"].filter((n) => names.includes(n));
}

// 같은 동네 안에서 걸어갈 만한 곳끼리. 주소가 없는 집이 많아 설명에 나온 지명으로 본다.
const HOODS = [
  /이태원|녹사평|해방촌|경리단|한남/, /용산역|신용산|삼각지|용리단|한강대로|아이파크/, /숙대|남영|효창|후암/,
  /강남역|역삼|서초/, /신사|가로수길|압구정|도산|청담/, /논현/, /삼성|코엑스|선릉|대치/,
  /홍대|합정|상수|연남|서교|망원|동교/, /마포역|공덕|애오개|도화|아현/,
  /성수|서울숲|뚝섬|연무장/, /왕십리|한양대|행당|마장|금호|옥수/,
];
const hoodsOf = (p: Place) => {
  const text = `${p.name} ${p.address ?? ""} ${p.note}`;
  return HOODS.flatMap((re, i) => (re.test(text) ? [i] : []));
};

// 한 끼 값이 아닌 것
const NOT_MEAL = /주차|발렛|입장|대관|콜키지|예약금|마무리|사이드|추가|사리|토핑|공깃밥|음료|커피|맥주|소주|하이볼|와인|후식|디저트/;
/** 확인된 한 끼 값 중 제일 싼 것 */
const cheapest = (p: Place) => {
  const all = p.prices.filter((x) => !NOT_MEAL.test(x.item ?? "") && x.won >= 6000).map((x) => x.won);
  return all.length ? Math.min(...all) : null;
};
const squeeze = (s: string) => s.replace(/\s/g, "");
/** 가격이 확인된 메뉴 먼저, 이어서 이름만 아는 메뉴. 문장에서 잘려 어색한 이름은 쓰지 않는다. */
function dishes(p: Place, cuts: Cut[], limit: number) {
  const ok = p.prices.filter((x) => {
    const item = x.item?.trim() ?? "";
    return /^[가-힣A-Za-z0-9 ·&]{2,14}$/.test(item) && !NOT_MEAL.test(item) && x.won >= 6000 && !/각각|기준|정도|가격|평균|메뉴|인당|점심|저녁|평일|주말|코스|세트|부터|약$|대략|[이가은는을를과와도에의]$/.test(item)
      && !cuts.some((c) => item.includes(c.name));
  });
  const fits = (x: { won: number }) => +(!limit || x.won <= limit);
  const names = new Set<string>();
  const priced = ok
    .sort((x, y) => fits(y) - fits(x))
    .map((x) => ({ item: x.item!.trim(), price: `${x.won.toLocaleString("en-US")}원` }))
    .filter((x) => !names.has(x.item) && names.add(x.item));
  const only = (p.dishes ?? [])
    .filter((d) => !cuts.some((c) => d.includes(c.name)) && !priced.some((x) => squeeze(x.item).includes(squeeze(d)) || squeeze(d).includes(squeeze(x.item))))
    .map((item) => ({ item, price: "" }));
  return [...priced, ...only].slice(0, 4);
}

const hourText = (h: number) => `${Math.floor(h) % 24}시${h % 1 === 0.5 ? " 반" : h % 1 ? ` ${Math.round((h % 1) * 60)}분` : ""}`;
function hoursText(p: Place, day: number) {
  const spans = readHours(p.note)[day];
  return spans?.length ? [...new Set(spans.map(([a, b]) => `${hourText(a)}~${hourText(b)}`))].join(", ") : "";
}

/** AI 답변에서 가게를 설명한 문장 하나. 질문이나 안내, 잘린 문장은 뺀다. */
export function wordsAbout(note: string) {
  const sentences = note.replace(/\([^)]*\)/g, "").split(/(?<=[다요죠음함됨]\.)\s+/).map((x) => x.trim().replace(/^[^가-힣A-Za-z0-9]+/, "").replace(/^([가-힣A-Za-z0-9 ·]{2,14}:|[가-힣]{2,4} —)\s*/, "").replace(/\s+/g, " "));
  return (
    sentences.find(
      (x) =>
        x.length >= 14 && x.length <= 90 && /[다요]\.$/.test(x) && /^[가-힣A-Za-z0-9]/.test(x) &&
        !/^(은|는|이|가|을|를|의|와|과|도|에|요|로|으로|에서|등|등이)\s/.test(x) &&
        !/알려\s?주|확인|추려|원하시|휴무|영업|\d{1,2}:\d{2}|\d시|평점|리뷰|주소|번출구|\d번 출구|원이|\d원|\||\?|추천(해요|할게요|합니다)\.$|네이버|구글|자료|식신|등록된|언급|목록|비교해|동선도|[★☆]/.test(x),
    ) ?? ""
  );
}

/** 방과 가게 이름으로 정해지는 0과 1 사이의 수. 같은 방에서는 늘 같다. */
function chance(seed: string, text: string) {
  let h = 2166136261;
  for (const c of seed + text) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32 || 1e-9;
}

/**
 * 한 곳을 뽑는다. first의 점수가 높은 집이 항상 먼저고, 그 안에서는 weight만큼 더 잘 뽑힌다.
 * 제일 많이 추천된 곳만 고르면 같은 동네 방은 모두 같은 가게가 되기 때문이다.
 */
function draw(places: Place[], seed: string, first: (p: Place) => number[], weight: (p: Place) => number): Place | null {
  const rows = places.map((p) => ({ p, s: [...first(p), chance(seed, p.name) ** (1 / weight(p))] }));
  rows.sort((a, b) => b.s.reduce((sum, v, i) => sum || v - a.s[i], 0));
  return rows[0]?.p ?? null;
}
/** 추천한 AI 회사가 많을수록 잘 뽑힌다 */
const trust = (p: Place) => [1, 1, 7, 14, 21][companies(p.ais).length];

const bareName = (name: string) => {
  const inside = name.match(/\(([^)]*[가-힣][^)]*)\)/)?.[1];
  const outside = name.replace(/\s*\([^)]*\)/g, "").trim();
  return !/[가-힣]/.test(outside) && inside ? inside.trim() : outside || name;
};
function toChoice(p: Place, at: number, day: number, kind: string, menus: Choice["menus"], leaf: string): Choice {
  const seen = p.prices.find((x) => !NOT_MEAL.test(x.item ?? "") || kind === "카페")?.text;
  return {
    name: bareName(p.name),
    at,
    kind,
    menu: kind === "카페" ? kind : (menus[0]?.item ?? kind),
    price: menus[0]?.price || seen || "가격 정보 없음",
    menus,
    hours: hoursText(p, day),
    address: p.address ?? "",
    words: wordsAbout(p.note),
    ais: companies(p.ais),
    naverPlaceId: p.naverPlaceId,
    source: p.questions.find((q) => q.startsWith(leaf)) ?? p.questions[0],
  };
}

const NONE: Result["passed"] = { meal: [], cafe: [] };

export function decide(room: Span & { id: string }, answers: Answer[], places: Place[], passed = NONE): Result | null {
  const time = pickTime(room, answers);
  if (!time) return null;
  const day = weekday(time.day);
  const cuts = cutsOf(answers);
  const allergy = cuts.some((c) => c.hard);
  const all = places.filter((p) => p.kinds.includes("밥집"));

  // 1. 못 먹는 것. 알레르기가 있으면 메뉴를 모르는 집도 뺀다.
  const safe = (list: Place[], cs: Cut[]) => list.filter((p) => !cs.some((c) => hits(p, c)) && (p.menuKnown || !cs.some((c) => c.hard)));
  let pool = safe(all, cuts);
  let used = cuts;
  // 싫어하는 것까지 빼면 갈 곳이 없을 때만 알레르기와 못 먹는 것만 뺀다.
  if (!pool.length) pool = safe(all, (used = cuts.filter((c) => c.hard)));
  const afterCuts = pool.length;

  // 2. 문 여는 곳, 제일 낮은 예산, 제일 많이 고른 음식. 하나도 안 남는 조건은 건너뛴다.
  const rules: string[] = [];
  const narrow = (name: string, keep: (p: Place) => boolean) => {
    const next = pool.filter(keep);
    if (!next.length) return false;
    if (next.length < pool.length) rules.push(name);
    pool = next;
    return true;
  };
  narrow("문 여는 곳", (p) => isOpen(readHours(p.note), day, time.hour, MEAL) !== false);
  const budgets = answers.map((a) => a.budget).filter(Boolean);
  const limit = budgets.length ? Math.min(...budgets) * 10000 : 0;
  if (limit) narrow(`${limit.toLocaleString("en-US")}원 이하`, (p) => (cheapest(p) ?? 0) <= limit);
  const votes = new Map<string, number>();
  for (const a of answers) for (const k of a.kinds) votes.set(k, (votes.get(k) ?? 0) + 1);
  for (const n of [...new Set(votes.values())].sort((a, b) => b - a)) {
    const kinds = [...votes].filter(([, v]) => v === n).map(([k]) => k);
    if (narrow(kinds.join(", "), (p) => p.cuisines.some((c) => kinds.includes(c)))) break;
  }

  // 3. 먹고 싶다고 한 것, 예산에 맞는 가격이 확인된 곳이 먼저. 그 안에서 여러 회사의 AI가 추천한 곳이 잘 뽑힌다
  const wants = [...new Set(answers.flatMap((a) => readNote(a.note).heard.filter((h) => !h.cut && !a.dropped.includes(h.name)).map((h) => h.name)))];
  const wish = (p: Place) => wants.filter((w) => wordsOf(p).includes(w.replace(/한 곳$|되는 곳$/, ""))).length;
  const left = pool.filter((p) => !passed.meal.includes(bareName(p.name)));
  const place = draw(left, room.id, (p) => [wish(p), limit && cheapest(p) ? 1 : 0], trust);

  // 4. 카페는 밥 먹고 1시간 반 뒤, 되도록 같은 동네에서
  const cafeAt = time.hour + MEAL;
  let cafe: Place | null = null;
  if (place && cafeAt <= LAST_CAFE) {
    const near = hoodsOf(place);
    // 메뉴를 모르는 카페는 빵과 우유, 갈래를 모르는 알레르기일 때만 뺀다.
    const risky = used.some((c) => c.hard && (!c.groups.length || c.groups.some((g) => ["밀가루", "유제품"].includes(g))));
    const cafes = places.filter((p) => p.kinds.includes("카페") && p !== place && !passed.cafe.includes(bareName(p.name)) && !used.some((c) => hits(p, c)) && (p.menuKnown || !risky)
      && isOpen(readHours(p.note), day, cafeAt, CAFE) !== false);
    cafe = draw(cafes, room.id, () => [], (p) => trust(p) * (hoodsOf(p).some((h) => near.includes(h)) ? 6 : 1));
  }

  const kind = place?.cuisines.find((c) => votes.has(c)) ?? place?.cuisines[0] ?? "밥집";
  return {
    day: time.day,
    hour: time.hour,
    answered: answers.length,
    free: time.free,
    meal: place && toChoice(place, time.hour, day, kind, dishes(place, used, limit), "places-dining"),
    cafe: cafe && toChoice(cafe, cafeAt, day, "카페", dishes(cafe, used, 0), "places-cafes"),
    total: all.length,
    cuts: used.map((c) => c.name),
    cutCount: all.length - afterCuts,
    rules,
    ruleCount: afterCuts - pool.length,
    left: pool.length,
    allergy,
    passed,
  };
}
