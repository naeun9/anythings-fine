import type { Choice, Result } from "@/lib/decide";
import { WEEK, date, month, weekday } from "@/lib/time";

// 카드(화면)와 저장되는 사진이 같이 쓰는 글자와 크기

export const clock = (at: number) => `${Math.floor(at)}시${at % 1 ? " 반" : ""}`;
export const dayText = (day: string) => `${month(day)}월 ${date(day)}일 ${WEEK[weekday(day)]}요일`;

export function countText({ answered, free }: Result, people: number) {
  const who = answered < people ? `답한 ${answered}명` : `${answered}명`;
  return free === answered ? `${who} 모두 가능` : `${who} 중 ${free}명 가능`;
}

/** 글자 크기 1일 때의 대략적인 너비 */
const widthOf = (text: string) =>
  [...text].reduce((sum, c) => sum + (/[가-힣ㄱ-ㅎㅏ-ㅣ一-龥ぁ-んァ-ヶ]/.test(c) ? 0.84 : c === " " ? 0.2 : /[A-ZWM&@%]/.test(c) ? 0.68 : /[il.,'’·!|]/.test(c) ? 0.27 : 0.54), 0);

/** 칸에 맞는 크기. 한 줄로 너무 작아지면 두 줄로 나눈다. */
export function fit(text: string, width: number, size: number, small = 20): { size: number; lines: string[] } {
  const one = Math.min(size, width / widthOf(text));
  if (one >= small) return { size: Math.floor(one * 2) / 2, lines: [text] };
  const words = text.split(" ");
  let best = { size: one, lines: [text] };
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const two = Math.min(small, ...lines.map((l) => width / widthOf(l)));
    if (two > best.size) best = { size: two, lines };
  }
  if (best.size < 14 && words.length === 1) {
    const cut = Math.ceil([...text].length / 2);
    const lines = [[...text].slice(0, cut).join(""), [...text].slice(cut).join("")];
    best = { size: Math.min(small, ...lines.map((l) => width / widthOf(l))), lines };
  }
  return { size: Math.floor(best.size * 2) / 2, lines: best.lines };
}

/** 앞면에는 "강남본점" 같은 지점 이름을 빼고 쓴다. 뒷면에는 다 쓴다. */
const shortName = (name: string) => name.replace(/\s+\S*점$/, "") || name;

export type Line = { text: string; x: number; y: number; size: number; height: number; weight: number };

/** 앞면 글자의 자리. 카드 안쪽(334×540) 기준 */
export function frontLines(result: Result, people: number): Line[] {
  const { meal, cafe } = result;
  const day = fit(dayText(result.day), 290, 40);
  const lines: Line[] = [
    { text: day.lines[0], x: 22, y: 22, size: day.size, height: 50, weight: 900 },
    { text: clock(result.hour), x: 22, y: 72, size: 40, height: 50, weight: 900 },
  ];
  if (result.free < result.answered) lines.push({ text: countText(result, people), x: 23, y: 124, size: 17, height: 24, weight: 800 });
  const shop = (choice: Choice, x: number, width: number) => {
    const name = fit(shortName(choice.name), width, 29);
    const height = name.lines.length > 1 ? 24 : 36;
    name.lines.forEach((text, i) => lines.push({ text, x, y: 376 + i * height, size: name.size, height, weight: 900 }));
    const menu = fit(choice.menu, width, 17, 13);
    menu.lines.forEach((text, i) => lines.push({ text, x: x + 1, y: 376 + name.lines.length * height + 4 + i * 18, size: menu.size, height: 21, weight: 700 }));
  };
  if (meal) shop(meal, 22, cafe ? 126 : 290);
  else {
    lines.push({ text: "밥집은 같이 골라주세요", x: 22, y: 376, size: 25, height: 36, weight: 900 });
    lines.push({ text: "조건에 맞는 곳을 못 찾았어요", x: 23, y: 416, size: 17, height: 21, weight: 700 });
  }
  if (cafe) shop(cafe, 210, 112);
  return lines;
}
