import assert from "node:assert/strict";
import { test } from "node:test";
import { budgetFromNote, freeFromNote, kindsFromNote, readNote } from "../lib/note.ts";
import { nameText, newRoomId, isRoomId, readAnswer, readNewRoom, type Room } from "../lib/room.ts";
import { dueAt, dueLabel, today, weekday } from "../lib/time.ts";

const NOW = +new Date("2026-12-30T15:00:00+09:00");
const good = { name: " 우리 신년회 ", area: "용산", people: 4, days: ["2027-01-10", "2027-01-08", "2027-01-09"], from: 12, to: 20, dueDay: "2027-01-04", dueHour: 21 };
const room: Room = { ...readNewRoom(good, NOW)!, id: "abcdefgh", answered: 0, closed: false, result: null };

test("한국 시간", () => {
  assert.equal(today(+new Date("2026-12-30T15:30:00Z")), "2026-12-31");
  assert.equal(weekday("2027-01-09"), 5);
  assert.equal(dueLabel(dueAt("2027-01-04", 21), NOW), "1/4 21시 마감");
  assert.equal(dueLabel(dueAt("2026-12-30", 21), NOW), "오늘 21시 마감");
  assert.equal(dueLabel(dueAt("2026-12-30", 21), +new Date("2026-12-30T20:18:00+09:00")), "42분 남음");
});

test("방 만들기 검사", () => {
  assert.equal(room.name, "우리 신년회");
  assert.deepEqual(room.days, ["2027-01-08", "2027-01-09", "2027-01-10"]);
  assert.equal(readNewRoom({ ...good, name: "  " }, NOW)?.name, "아무거나");
  const bad = [{ area: "부산" }, { people: 1 }, { people: 11 }, { days: [] }, { days: ["2026-12-30"] }, { days: ["2027-02-30"] }, { from: 20, to: 20 }, { dueDay: "2027-01-08" }, { dueDay: "2026-12-30", dueHour: 14 }];
  for (const part of bad) assert.equal(readNewRoom({ ...good, ...part }, NOW), null, JSON.stringify(part));
  assert.equal(readNewRoom(null, NOW), null);
  for (let i = 0; i < 200; i++) assert.ok(isRoomId(newRoomId()));
});

test("답 검사", () => {
  const a = readAnswer({ name: "지수", free: ["2027-01-09T18", "2027-01-09T18", "2027-01-09T22", 3], kinds: ["한식", "분식"], budget: 2.2, note: 5 }, room);
  assert.deepEqual(a, { name: "지수", free: ["2027-01-09T18"], kinds: ["한식"], budget: 0, note: "", dropped: [] });
  assert.equal(readAnswer({ name: "", free: ["2027-01-09T18"] }, room), null);
  assert.equal(readAnswer({ name: "지수", free: [] }, room), null);
  assert.deepEqual(readAnswer({ name: "지수", free: ["2027-01-09T18"], kinds: ["일식", "한식"] }, { ...room, area: "마포" })?.kinds, ["한식"]);
});

test("이름", () => {
  assert.equal(nameText(" 가\n나 ", 8), "가 나");
  assert.equal(nameText("가\ud83d", 8), "가");
  assert.equal(nameText("👨‍👩‍👧‍👦", 8), "👨‍👩‍👧‍👦");
  for (const blank of ["", " ", "\u200b", "\u3164", "\u202e", 3]) assert.equal(nameText(blank, 8), "");
});

test("긴 글도 빨리 읽는다", () => {
  const bits = ["안 ", "먹", "고 싶어", "이랑 ", "가", " ", ",", "3만", "토요일 ", "6시 이후", "만 돼", "싫", "좋", "하고 ", "."];
  for (let i = 0; i < 4000; i++) {
    let note = "";
    while (note.length < 80) note += bits[(Math.random() * bits.length) | 0];
    const start = performance.now();
    readNote(note);
    freeFromNote(note, room, new Set());
    budgetFromNote(note);
    assert.ok(performance.now() - start < 100, note);
  }
});

test("참고할 것 읽기", () => {
  const names = (t: string) => readNote(t).heard.map((h) => (h.cut ? "-" : "+") + h.name);
  assert.deepEqual(names("새우 알레르기, 오이 싫어, 어제 마라탕 먹음, 파스타 먹고 싶어"), ["-새우", "-오이", "-마라탕", "+파스타"]);
  assert.deepEqual(names("오이 싫어 파스타 먹고 싶어"), ["-오이", "+파스타"]);
  assert.equal(readNote("새우 알레르기").heard[0].hard, true);
  assert.equal(readNote("새우 알레르기, 2.5만원까지").hint, "");
  assert.match(readNote("새우").hint, /못 먹는지/);
  assert.equal(readNote("토요일 6시 이후만 돼").hint, "되는 시간에 반영됨");
  assert.deepEqual(kindsFromNote("일식 먹고 싶어, 중식 싫어", ["한식", "중식", "일식"]), ["일식"]);
  for (const [t, v] of [["3만원까지", 3], ["2.5만", 2.5], ["만 5천원 이하", 1.5], ["25,000원", 2.5], ["만원", 1], ["5000원 이하", 1], ["조용한 데", null]] as const) assert.equal(budgetFromNote(t), v, t);
});

test("글에 쓴 시간 반영", () => {
  const sat = (s: Set<string>) => [...s].filter((k) => k.startsWith("2027-01-09")).map((k) => +k.split("T")[1]).sort((a, b) => a - b);
  assert.deepEqual(sat(freeFromNote("토요일 6시 이후만 돼", room, new Set(["2027-01-09T13"]))), [18, 19, 20]);
  assert.deepEqual(sat(freeFromNote("토요일 점심은 안 돼", room, new Set())), [15, 16, 17, 18, 19, 20]);
});
