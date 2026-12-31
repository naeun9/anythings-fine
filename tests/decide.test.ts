import assert from "node:assert/strict";
import { test } from "node:test";
import { companies, decide, pickTime, wordsAbout } from "../lib/decide.ts";
import { isOpen, readHours } from "../lib/hours.ts";
import type { Place } from "../lib/places.ts";
import type { Answer } from "../lib/room.ts";

const FRI = "2027-01-08";
const SAT = "2027-01-09";
const room = { id: "abcdefgh", days: [FRI, SAT], from: 12, to: 20 };
const at = (day: string, from: number, to = from) => Array.from({ length: to - from + 1 }, (_, i) => `${day}T${from + i}`);
const answer = (part: Partial<Answer> = {}): Answer => ({ name: "가", free: at(SAT, 12, 20), kinds: [], budget: 0, note: "", dropped: [], ...part });
const place = (name: string, part: Partial<Place> = {}): Place => ({
  name, region: "", kinds: ["밥집"], cuisines: ["한식"], ais: ["openai/gpt"], foods: [], menuKnown: true, prices: [], address: null, naverPlaceId: null, note: "", questions: ["places-dining--x"], ...part,
});

test("영업시간 읽기", () => {
  const open = (note: string, day: number, hour: number) => isOpen(readHours(note), day, hour, 1.5);
  const split = "월~금 11:00~15:00·17:00~21:30, 토 11:00~15:00·17:00~20:00";
  assert.deepEqual([open(split, 0, 12), open(split, 0, 14), open(split, 5, 18), open(split, 5, 19), open(split, 6, 12)], [true, false, true, false, false]);
  assert.deepEqual([open("화요일 정기휴무이며", 1, 18), open("화요일 정기휴무이며", 2, 18)], [false, null]);
  assert.deepEqual([open("월·화 휴무로 안내", 1, 18), open("월·화 휴무로 안내", 2, 18)], [false, null]);
  assert.equal(open("월·금 13:30~익일 01:00", 2, 23), true);
  assert.equal(open("(화~일 17:00~01:00)", 5, 23), true);
  assert.deepEqual([open("11:30~21:20(브레이크타임 15:00~17:30)", 3, 18), open("11:30~21:20(브레이크타임 15:00~17:30)", 3, 16)], [true, false]);
  assert.equal(open("브레이크타임 없이 11:00~22:00 운영", 3, 16), true);
  assert.equal(open("평일(11:00~15:00, 17:30~21:30)만 운영해 주말 방문은 불가", 5, 18), false);
  assert.equal(open("오전 11시부터 저녁 9시까지", 3, 18), true);
  assert.equal(open("평점 4.9/5, 가격 12,000~20,000원", 3, 18), null);
});

test("시간 고르기", () => {
  const time = (...answers: Answer[]) => pickTime(room, answers);
  assert.deepEqual([time(answer(), answer())?.day, time(answer(), answer())?.hour], [SAT, 18]);
  // 다 같이 되는 때가 없으면 제일 많이 되는 때
  const split = time(answer({ free: at(FRI, 18, 20) }), answer({ free: at(SAT, 12, 13) }), answer({ free: at(SAT, 13, 14) }));
  assert.deepEqual([split?.day, split?.hour, split?.free], [SAT, 13, 2]);
  // 18시에 와서 바로 가야 하는 사람보다 오래 있을 수 있는 때가 먼저
  assert.equal(time(answer({ free: [...at(SAT, 12, 14), ...at(SAT, 18)] }))?.hour, 12);
  assert.equal(time(answer({ free: at(FRI, 18, 19) }), answer({ free: at(SAT, 18, 19) }))?.day, FRI);
  assert.equal(pickTime(room, []), null);
});

test("못 먹는 것은 항상 뺀다", () => {
  const list = [place("새우집", { foods: ["해산물"], ais: ["openai/a", "anthropic/b", "google/c"] }), place("모르는 집", { menuKnown: false }), place("된장집")];
  const r = decide(room, [answer({ note: "새우 알레르기" }), answer({ kinds: ["일식"], note: "새우 먹고 싶어" })], list)!;
  assert.equal(r.meal?.name, "된장집");
  assert.deepEqual([r.total, r.cutCount, r.left, r.allergy, r.cuts], [3, 2, 1, true, ["새우"]]);
  // 남는 집이 없으면 알레르기가 있는 집을 고르지 않고 비워둔다
  const none = decide(room, [answer({ note: "새우 알레르기" })], list.slice(0, 2))!;
  assert.deepEqual([none.meal, none.cafe, none.day], [null, null, SAT]);
  // 싫어하는 것뿐이면 갈 곳이 없을 때 봐준다
  assert.equal(decide(room, [answer({ note: "새우 싫어" })], list.slice(0, 1))!.meal?.name, "새우집");
  assert.deepEqual([decide(room, [answer({ note: "새우 싫어", dropped: ["새우"] })], list)!].map((x) => [x.cuts, x.left]), [[[], 3]]);
});

test("음식 종류, 예산, 영업시간", () => {
  const list = [
    place("비싼 한식", { prices: [{ item: "갈비", text: "40,000원", won: 40000 }] }),
    place("싼 한식", { prices: [{ item: "국수", text: "9,000원", won: 9000 }] }),
    place("일식집", { cuisines: ["일식"] }),
    place("토요일 쉬는 집", { note: "매주 토요일 휴무" }),
    place("카페", { kinds: ["카페"], questions: ["places-cafes--x"] }),
    place("일찍 닫는 카페", { kinds: ["카페"], ais: ["openai/a", "google/b"], note: "매일 10:00~18:00" }),
  ];
  const r = decide(room, [answer({ kinds: ["한식"], budget: 5 }), answer({ kinds: ["한식", "일식"], budget: 1 })], list)!;
  assert.deepEqual([r.meal?.name, r.meal?.menu, r.meal?.price, r.cafe?.name, r.cafe?.at], ["싼 한식", "국수", "9,000원", "카페", 19.5]);
  assert.deepEqual([r.rules, r.total, r.ruleCount, r.left], [["문 여는 곳", "10,000원 이하", "한식"], 4, 3, 1]);
  // 많이 고른 음식이 없는 동네면 그다음 음식으로
  assert.equal(decide(room, [answer({ kinds: ["중식"] }), answer({ kinds: ["중식", "일식"] })], list)!.meal?.name, "일식집");
  // 밤늦게 만나면 카페는 뺀다
  assert.equal(decide(room, [answer({ free: at(SAT, 20) })], list)!.cafe, null);
  // 같은 방은 다시 정해도 같은 결과
  assert.deepEqual(decide(room, [answer()], list), decide(room, [answer()], [...list].reverse()));
});

test("메뉴", () => {
  const p = place("집", { prices: [{ item: "된장찌개", text: "9,000원", won: 9000 }], dishes: ["된장찌개", "새우전", "제육볶음"] });
  const r = decide(room, [answer({ note: "새우 싫어" })], [p, place("집2", { foods: ["해산물"] })])!;
  assert.deepEqual(r.meal!.menus, [{ item: "된장찌개", price: "9,000원" }, { item: "제육볶음", price: "" }]);
});

test("AI 회사 이름", () => {
  assert.deepEqual(companies(["serpapi/naver-ai-mode", "serpapi/naver-ai-overview", "google/gemini-3.5-flash-lite", "serpapi/google-ai-overview", "openai/gpt-6-luna", "anthropic/claude-haiku-5.5"]), ["네이버", "구글", "챗GPT", "클로드"]);
});

test("다른 곳 추천", () => {
  const list = [...Array.from({ length: 6 }, (_, i) => place(`밥집${i}`)), ...Array.from({ length: 4 }, (_, i) => place(`찻집${i}`, { kinds: ["카페"], questions: ["places-cafes--x"] }))];
  const passed = { meal: [] as string[], cafe: [] as string[] };
  const seen: string[] = [];
  for (let i = 0; i < 6; i++) {
    const r = decide(room, [answer()], list, passed)!;
    seen.push(r.meal!.name);
    passed.meal = [...passed.meal, r.meal!.name];
  }
  assert.equal(new Set(seen).size, 6);
  assert.equal(decide(room, [answer()], list, passed)!.meal, null);
  // 마지막에 넘긴 곳을 빼면 바로 그 집으로 돌아간다
  assert.equal(decide(room, [answer()], list, { ...passed, meal: passed.meal.slice(0, 3) })!.meal!.name, seen[3]);
});

test("방마다 골고루, 많이 추천된 곳은 더 자주", () => {
  const list = Array.from({ length: 20 }, (_, i) => place(`밥집${i}`, i ? {} : { ais: ["openai/a", "anthropic/b", "google/c"] }));
  const count: Record<string, number> = {};
  for (let i = 0; i < 400; i++) {
    const name = decide({ ...room, id: `room${i}` }, [answer()], list)!.meal!.name;
    count[name] = (count[name] ?? 0) + 1;
  }
  assert.equal(Object.keys(count).length, 20);
  assert.ok(count["밥집0"] > 100 && count["밥집0"] < 240, String(count["밥집0"]));
});

test("AI가 남긴 말", () => {
  assert.equal(wordsAbout("특징: 숙성 돼지고기 구이 전문점으로 웨이팅이 끊이지 않는 곳입니다."), "숙성 돼지고기 구이 전문점으로 웨이팅이 끊이지 않는 곳입니다.");
  assert.equal(wordsAbout("요. 영업시간은 방문 전에 한 번 확인해 주세요. 강남역 쪽인지 알려주시면 더 추려드릴게요."), "");
  assert.equal(wordsAbout("등 428곳이 등록된 목록에 함께 올라 있습니다."), "");
});
