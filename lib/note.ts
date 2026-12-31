import { BUDGETS, KINDS, hoursOf, slot, type Room } from "./room";
import { WEEK, weekday } from "./time";

// "참고할 것"에 쓴 말을 읽는다. 읽지 못한 말은 버리지 않고 메모로 남긴다.

export type Heard = { name: string; cut: boolean; hard: boolean };

/** 쓴 글을 한 가지 이야기씩 나눈다. */
export function split(note: string): string[] {
  // 쉼표가 없어도 "싫어", "먹었어", "좋아"처럼 말이 끝나는 곳에서 끊는다
  const end = /((?:알레르기|알러지)(?:가|도)?(?: ?(?:있|심)[가-힣]*)?|(?:못|안) ?먹[가-힣]*|먹(?:었|음)[가-힣]*|싶[가-힣]*|싫[가-힣]*|좋(?:아|음|다|고|지만)[가-힣]*|땡[가-힣]*|당(?:겨|김)[가-힣]*|질(?:려|림|렸)[가-힣]*|별로[야임]|빼(?:고|줘|자)?|만 ?(?:\d천 ?)?원? ?(?:까지|이하|이내)[가-힣]*|(?:돼(?!지)|가능)[가-힣]*|않[가-힣]*)(\s+)(?!않|싶)/g;
  note = note.replace(end, (all, word) => /((?<!까)지|는|은|을|던)$/.test(word) ? all : word + ',');
  note = note.replace(/(\d),(\d{3})/g, '$1$2').split(/[,\n]|\.(?!\d)/).map((x) => {
    const m = x.match(/^(.*?[가-힣])(?:(?<!오|볶|구|말|냉)이랑|랑|하고|와|과)\s+(\S+)\s+((?:알레르기|알러지|못|안|싫|별로|먹고|좋|땡|당기|빼).*)$/);
    return m ? m[1].split(/(?:(?<!오|볶|구|말|냉)이랑|랑|하고|와|과)\s+/).concat(m[2]).map((f) => f + ' ' + m[3]).join(',') : x;
  }).join(',');
  return note.split(/[,\n]|\.(?!\d)|(?<=못 먹)고|(?<=싫)고|(?<=먹었)고|(?<=좋)고|(?<=싶)고|(?<=[은는])데(?=\s)|지만/).map((x) => x.trim()).filter((x) => x && !/^(진짜|그리고|근데|또|ㅋ+|ㅎ+|ㅠ+)$/.test(x));
}

/** "토요일 6시 이후만 돼", "일요일 점심은 안 돼" 같은 말 */
function readTime(part: string, days: string[]) {
  const m = part.match(/(점심|저녁|(\d{1,2}) ?시 ?(이후|부터|넘어서?|전|까지))(만|은|는|에는|에)? ?(돼|되|가능|괜찮|안|못)/);
  if (!m) return null;
  const n = m[2] ? (+m[2] < 11 ? +m[2] + 12 : +m[2]) : 0;
  const early = /전|까지/.test(m[3] || "");
  const inside = (h: number) => (m[1] === "점심" ? h < 15 : m[1] === "저녁" ? h >= 17 : early ? h < n : h >= n);
  const name = (day: string) => WEEK[weekday(day)];
  const long = days.filter((d) => part.includes(name(d) + "요일"));
  const named = long.length ? long : days.filter((d) => new RegExp("(^|\\s)" + name(d) + "(\\s|은|는|에|만|$)").test(part));
  return { days: named.length ? named : days, inside, no: m[5] === "안" || m[5] === "못", only: m[4] === "만" };
}

function readWords(note: string) {
  const cut: [RegExp, string][] = [[/날생선|날 ?것|(^|\s)회(는|도|를)?(\s|$)/, '날생선'], [/해산물|해물/, '해산물'], [/새우/, '새우'], [/돼지|삼겹/, '돼지고기'], [/소고기/, '소고기'], [/닭|치킨/, '닭고기'], [/곱창|막창|내장/, '내장'], [/매운|매워/, '매운 것'], [/밀가루|글루텐/, '밀가루'], [/유제품|우유|치즈/, '유제품'], [/땅콩|견과/, '견과류'], [/웨이팅|줄 ?서/, '웨이팅']];
  const keep: [RegExp, string][] = [[/조용/, '조용한 곳'], [/주차/, '주차되는 곳']];
  const out: Heard[] = [];
  let lost = false, bare = '', timed = false;
  const tidy = (x: string) => x.replace(/^(나|난|저는?|요즘|진짜|너무|오늘은?)\s+/, '').replace(/(은|는|을|를)$/, '').replace(/(..)(가|도|만|(?<!볶|구|말|오|냉|덮)이)$/, '$1').trim();
  for (const part of split(note)) {
    if (readTime(part, [])) { timed = true; continue; }
    const got: { name: string; cut: boolean }[] = [];
    const money = /\d ?만|(^|\s)만 ?(5천|원)|\d000/.test(part);
    const ate = part.match(/(?:어제|그제|전날|아까|방금)\s*(?:점심|저녁)?에?\s*(.{1,10}?)\s*먹/);
    const no = /안 ?(먹|좋아|땡|당|내켜)|(좋아하지|먹고 ?싶지|땡기지|당기지|먹지|좋지) ?(는 ?)?않|못 ?먹|싫|별로|질려|질림|빼|알레르기|알러지/.test(part);
    const want = !no && part.match(/^(.{1,14}?)\s*(?:먹고 ?싶|땡|좋아|좋$|당겨|당김)/);
    const nope = no && part.match(/^(.{1,14}?)\s*(?:알레르기|알러지|못 ?먹|안 ?(?:먹|좋아|땡|당|내켜)|좋아하지|먹고 ?싶지|땡기지|당기지|먹지|좋지|싫|별로|질려|질림|빼)/);
    if (/^(난 |나는? )?(진짜 )?(아무거나|뭐든|전부|다) ?(다 )?좋/.test(part)) continue;
    if (!no && !ate && KINDS.some((x) => part.includes(x))) continue;
    if (/밥만/.test(part)) got.push({ name: '밥만', cut: false });
    else if (/카페/.test(part)) got.push(no ? { name: '카페', cut: true } : { name: '카페까지', cut: false });
    else if (ate) got.push({ name: tidy(ate[1]), cut: true });
    else if (want && !money) got.push({ name: tidy(want[1]), cut: false });
    else {
      for (const [re, name] of cut) if (re.test(part)) { if (no) got.push({ name, cut: true }); else bare = name; }
      if (nope && got.length) {
        let rest = nope[1];
        for (const [re] of cut) rest = rest.replace(re, ' ');
        if (/[가-힣]{2,}/.test(rest.replace(/(진짜|너무|요즘|음식|종류|고기|[은는을를도거것건])(?=\s|$)/g, ' '))) lost = true;
      }
      for (const [re, name] of keep) if (re.test(part)) got.push({ name, cut: false });
      if (!got.length && nope && !money) got.push({ name: tidy(nope[1]), cut: true });
    }
    const hard = /알레르기|알러지|못 ?먹/.test(part);
    const real = got.filter((g) => g.name).map((g) => ({ ...g, name: g.name.replace(/ (또|더|좀|너무|진짜)$/, '').replace(/ 거$/, ' 것'), hard: hard && g.cut }));
    if (!real.length && !money) lost = true;
    out.push(...real);
  }
  return { out, lost, bare, timed };
}

/** 화면에 보여줄 말. 같은 음식을 두 번 적으면 나중 말을 따르고, 알레르기와 못 먹는 것은 항상 이긴다. */
export function readNote(note: string) {
  const { out, lost, bare, timed } = readWords(note);
  const last: Record<string, Heard> = {};
  for (const h of out) if (!last[h.name] || !last[h.name].hard || h.hard) last[h.name] = h;
  const hint = bare ? `${bare}: 못 먹는지, 먹고 싶은지 적어주세요` : lost ? "나머지는 메모로 전달" : timed ? "되는 시간에 반영됨" : "";
  return { heard: Object.values(last), hint };
}

/** 글에서 시간을 말한 부분만 */
export const timesIn = (note: string) => split(note).filter((part) => readTime(part, [])).join("\n");

/** 글에 쓴 시간을 칠한 시간에 반영한다. */
export function freeFromNote(note: string, room: Pick<Room, "days" | "from" | "to">, free: Set<string>) {
  const next = new Set(free);
  const hours = hoursOf(room);
  for (const part of split(note)) {
    const t = readTime(part, room.days);
    if (!t) continue;
    for (const d of t.days) {
      const blank = !hours.some((h) => next.has(slot(d, h)));
      for (const h of hours) {
        const set = (on: boolean) => (on ? next.add(slot(d, h)) : next.delete(slot(d, h)));
        if (t.inside(h)) set(!t.no);
        else if (t.only && !t.no) set(false);
        else if (t.no && blank) set(true);
      }
    }
  }
  return next;
}

export const kindsFromNote = (note: string, allowed: string[]) =>
  allowed.filter((x) => split(note).some((q) => q.includes(x) && !/싫|안 |못|빼|별로|질|않|먹었|먹음/.test(q)));

/** "3만원", "만 5천원", "25,000원"을 예산 단계로. 글에 돈 이야기가 없으면 null */
export function budgetFromNote(note: string): number | null {
  const plain = note.replace(/,/g, "");
  const man = note.match(/(\d{1,2})(?:\.(5))? ?만 ?(5천)?/);
  const raw = plain.match(/(\d{1,3})([05])000/);
  const small = plain.match(/(\d)000/);
  let won: number;
  if (man) won = +man[1] + (man[2] || man[3] ? 0.5 : 0);
  else if (/(^|[\s,])만 ?(5천|원)/.test(note)) won = /만 ?5천/.test(note) ? 1.5 : 1;
  else if (raw) won = +raw[1] + (raw[2] === "5" ? 0.5 : 0);
  else if (small) won = 1;
  else return null;
  // 제일 낮은 단계보다 적게 써도 "상관없음"이 되지 않게 한다.
  return BUDGETS.reduce((best, w) => (w && w <= won ? w : best), BUDGETS[1]);
}
