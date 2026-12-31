// 아무거나: GenRank 동네별 식당·카페 추천을 받아 가게 단위로 정리한다. (Node 20 이상, 설치할 패키지 없음)
//   node --env-file=.env.local scripts/collect-places.mjs              기본 4개 구
//   node --env-file=.env.local scripts/collect-places.mjs seoul-jongno 원하는 동네
//   node --env-file=.env.local scripts/collect-places.mjs --all        전체 동네
//   node scripts/collect-places.mjs --cached                           API 호출 없이 다시 정리만
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";

const BASE = process.env.GENRANK_BASE ?? "https://www.genrank.com/api/v2";
const KEY = process.env.GENRANK_API_KEY;
const RAW = "data/raw";
const OUT = "data/places.json";
const DEFAULT = ["seoul-gangnam", "seoul-mapo", "seoul-seongdong", "seoul-yongsan"];
const LEAF = /^places-(dining|cafes)/;
const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));

async function api(path) {
  for (let i = 0; i < 4; i++) {
    const res = await fetch(`${BASE}${path}`, { headers: { Authorization: `Bearer ${KEY}` } });
    const body = await res.json().catch(() => ({}));
    if (res.ok) return { body, left: res.headers.get("x-quota-remaining") };
    const retry = body.code === "RATE_LIMITED" || res.status === 503;
    if (!retry) throw new Error(`${res.status} ${body.code ?? ""} ${body.error ?? ""}`);
    await sleep(Number(res.headers.get("retry-after") ?? 10) + 1);
  }
  throw new Error("여러 번 시도했지만 응답이 없습니다. 잠시 뒤 다시 실행하세요.");
}

async function download(args) {
  if (!KEY) throw new Error("GENRANK_API_KEY가 없습니다. .env.local에 넣어 주세요.");
  const { body } = await api("/regions?language=ko");
  const picked = args.filter((a) => !a.startsWith("--"));
  const want = picked.length ? picked : DEFAULT;
  const regions = args.includes("--all") ? body.regions : body.regions.filter((r) => want.includes(r.slug));
  const missing = args.includes("--all") ? [] : want.filter((s) => !regions.some((r) => r.slug === s));
  if (missing.length) console.warn("없는 동네:", missing.join(", "));
  const names = Object.fromEntries(regions.map((r) => [r.slug, r.name_ko]));
  const slugs = regions.flatMap((r) => r.leaves.filter((l) => LEAF.test(l.key)).map((l) => `${l.key}--${r.slug}`));
  console.log(`동네 ${regions.length}곳, 질문 ${slugs.length}개 (하루 한도에서 질문 1개당 1건)`);

  await mkdir(RAW, { recursive: true });
  for (let i = 0; i < slugs.length; i += 20) {
    const { body: b, left } = await api(`/questions/results?language=ko&slugs=${slugs.slice(i, i + 20).join(",")}`);
    for (const r of b.results) {
      const region = r.question.slug.split("--")[1];
      await writeFile(`${RAW}/${r.question.slug}.json`, JSON.stringify({ ...r, region, regionName: names[region] }));
    }
    if (b.missing?.length) console.warn("결과 없음:", b.missing.join(", "));
    console.log(`${Math.min(i + 20, slugs.length)}/${slugs.length} 받음, 오늘 남은 횟수 ${left ?? "?"}`);
  }
}

// ---- 답변에서 그 가게 얘기만 잘라내기 ----
const HEAD = /^\s*#{1,6}\s/;
const ITEM = /^\s*(?:[-*•]\s|\||\d+[.)]\s)/;
const FOOTNOTE = /^\s*\[\d+\]\s*\[/;
const NOT_SHOP = /^(네이버|카카오|구글|다이닝코드|식신|캐치테이블|테이블링|망고플레이트|미쉐린|블루리본|인스타그램|유튜브)|(골목|거리|먹자골목|시장)$/;

// AI마다 이름을 조금씩 다르게 적는다: "소문난 집 (본점)", "소문난 집 성수점", "소문난 집"
export function aliases(name) {
  const out = new Set([name]);
  const bare = name.replace(/\s*\([^)]*\)/g, "").trim();
  out.add(bare);
  const inside = name.match(/\(([^)]{3,})\)/)?.[1];
  if (inside && /[가-힣]/.test(inside) && !/점$|역$|베이커리|카페/.test(inside)) out.add(inside);
  const words = bare.split(" ");
  if (words.length > 1 && /(점|플래그십|강남|성수|합정|용산|홍대|서울|사동|강남역)$/.test(words.at(-1))) {
    const short = words.slice(0, -1).join(" ").replace(/\s?(성수|강남|용산|마포|서울)$/, "");
    if (short.length >= 2) out.add(short);
  }
  return [...out].filter((x) => x.length >= 2).sort((x, y) => y.length - x.length);
}

const find = (line, names, from = 0) => {
  for (const n of names) {
    const at = line.indexOf(n, from);
    if (at >= 0) return { at, end: at + n.length };
  }
  return null;
};
const clean = (s) => s
  .replace(/\(?\[([^\]]*)\]\((https?:[^)]*)\)\)?/g, (_, t) => (/^[\w.-]+\.\w+$/.test(t) ? "" : t))
  .replace(/https?:\S+/g, "").replace(/\[[\d, ]+\]/g, "").replace(/\*\*|^\s*[|#*•-]+\s*/g, "")
  .replace(/\s+/g, " ").trim();

export function snippets(text, names, others) {
  const lines = text.split(/\r?\n/);
  const hasOther = (l) => others.some((o) => find(l, o));
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (FOOTNOTE.test(lines[i])) continue;
    const hit = find(lines[i], names);
    if (!hit) continue;
    const parts = [];
    if (HEAD.test(lines[i])) {
      // 제목 줄이면 다음 제목 전까지가 그 가게 설명이다
      if (hasOther(lines[i])) continue;
      for (let j = i + 1; j < lines.length && !HEAD.test(lines[j]) && !FOOTNOTE.test(lines[j]); j++) {
        if (hasOther(lines[j])) break;
        parts.push(lines[j]);
      }
    } else {
      let end = lines[i].length;
      for (const o of others) {
        const p = find(lines[i], o, hit.end);
        if (p) end = Math.min(end, p.at);
      }
      parts.push(lines[i].slice(hit.end, end));
      if (end === lines[i].length) {
        const indent = lines[i].search(/\S/);
        for (let j = i + 1; j < lines.length && j <= i + 6; j++) {
          const l = lines[j];
          if (!l.trim() || HEAD.test(l) || hasOther(l) || find(l, names)) break;
          if (ITEM.test(l) && l.search(/\S/) <= indent) break;
          parts.push(l);
        }
      }
    }
    const s = clean(parts.join("\n").split("\n").map(clean).join(" ")).replace(/^[\s:—–,)|-]+/, "").slice(0, 400);
    if (s.length > 3) out.push(s);
  }
  return out;
}

const naverPlace = (text, names) => {
  for (const m of text.matchAll(/\[([^\]]+)\]\(https?:\/\/(?:map\.naver\.com\/p\/entry|m\.place\.naver\.com)\/(?:place|restaurant)\/(\d+)/g)) {
    if (names.some((n) => m[1].trim() === n)) return m[2];
  }
  return null;
};

// "돼지곱창전골(대) 45,000원", "2~5만원대", "3만 9천 원"
const NUM = String.raw`\d{1,3}(?:,\d{3})+|\d{4,6}|\d+(?:\.\d+)?\s*만(?:\s*\d\s*천)?`;
const PRICE = new RegExp(String.raw`(?:(?:${NUM}|\d+)\s*[~∼–-]\s*)?(${NUM})\s*원(?:대)?`, "g");
export function prices(s, names = []) {
  return [...s.matchAll(PRICE)].map((m) => {
    const [, man, chun] = m[1].match(/([\d.]+)\s*만(?:\s*(\d)\s*천)?/) ?? [];
    const won = man ? Math.round(parseFloat(man) * 10000) + Number(chun ?? 0) * 1000 : Number(m[1].replace(/,/g, ""));
    const before = s.slice(Math.max(0, m.index - 24), m.index).split(/[.,·|:;!?~()（）]\s|[,|]|원|\s(?:점심|저녁)\s?$/).at(-1);
    const item = names.reduce((t, n) => t.replace(n, ""), before).replace(/^[\s)]*(과|와|은|는|에서|로는)\s/, "").replace(/(은|는|이|가)\s*$/, "").replace(/[(\s]+$/, "").trim();
    return { item: /[가-힣]{2}/.test(item) ? item : null, text: m[0].trim(), won };
  }).filter((p) => p.won >= 1000 && p.won <= 500000);
}

const NOT_ROAD = /^(하나로|특가로|별도로|따로|새로|바로|서로|주로|실제로|별로|최대로|그대로|대로).*$/;
const ADDRESS = /[가-힣]+\d*(?:대로|로|길)(?:\s?\d+[가-힣]?길)?\s?\d+(?:-\d+)?(?!\d|번|분|미터|m|층|년|시)/;

// "못 먹는 것" 버튼과 1:1로 대응한다. 헷갈리면 걸리는 쪽으로 넓게 잡는다.
export const FOODS = {
  날생선: /(?<![가-힣])회(?![가-힣])|(?:생선|모[둠듬]|숙성|참치|광어|물)회|회덮밥|스시|초밥|사시미|오마카세|카이센|사케동|네기도로|연어장/,
  해산물: /해산물|해물|조개|새우|게장|꽃게|대게|킹크랩|랍스터|(?<![가-힣])굴(?![가-힣])|굴보쌈|굴국밥|굴짬뽕|굴비|오징어|낙지|낙곱새|문어|[쭈주]꾸미|장어|히츠마부시|생선|연어|참치|아귀|아구|스시|초밥|사시미|오마카세|카이센|짬뽕|봉골레|알탕|비스크|멸치/,
  돼지고기: /돼지|삼겹|목살|갈매기살|족발|보쌈|돈[카까]츠|돈[까가]스|순대|제육|수육|국밥|탕수육|감자탕|짜글이|부대찌개|짜장|동파육|돈코츠|베이컨|까르보나라|만두|딤섬|오향장육/,
  소고기: /소고기|쇠고기|한우|갈비|스테이크|불고기|육회|설렁탕|곰탕|양지|차돌|규카츠|규동|안심|등심|국밥|평양냉면|스지|야키니쿠|버거|우육면/,
  닭고기: /닭|치킨|삼계|야키토리|곱도리탕|깐풍기|유린기|라조기/,
  내장: /곱창|막창|대창|순대|내장|낙곱새|곱도리탕|천엽/,
  양고기: /양고기|양갈비|양꼬치|징기스칸|(?<![가-힣])램(?![가-힣])/,
  매운것: /매운|매콤|칼칼|마라|떡볶이|불닭|짬뽕|얼큰|낙곱새|짜글이|사천|훠궈|김치찌개|제육/,
  밀가루: /파스타|스파게티|뇨끼|라자냐|피자|국수|냉면|라멘|라면|우동|짜장|짬뽕|만두|딤섬|빵|버거|샌드위치|베이커리|케이크|크루아상|브런치|돈[카까]츠|돈[까가]스|튀김|타코|와플|스콘|쿠키|도넛|우육면/,
  유제품: /치즈|크림|우유|라떼|케이크|아이스크림|젤라또|피자|까르보나라|그라탕|라자냐|요거트|버터|티라미수|크루아상/,
};
// AI 답변에서 메뉴 이름을 찾는다. 끝말이 요리 이름인 낱말만 본다.
const END = "덮밥|솥밥|국밥|비빔밥|볶음밥|쌈밥|김밥|초밥|오므라이스|정식|한상|백반|곰탕|설렁탕|갈비탕|삼계탕|감자탕|매운탕|추어탕|해물탕|도가니탕|꼬리곰탕|마라탕|알탕|해장국|순댓국|순대국|선짓국|미역국|떡국|된장국|찌개|전골|샤브샤브|스키야키|나베|훠궈|칼국수|잔치국수|막국수|쌀국수|콩국수|국수|냉면|밀면|쫄면|우육면|탄탄면|짜장면|짬뽕|라멘|우동|소바|수제비|만둣국|만두|딤섬|샤오롱바오|파스타|스파게티|까르보나라|봉골레|라구|뇨끼|라자냐|리조또|리소토|피자|스테이크|비프웰링턴|웰링턴|버거|샌드위치|타코|브리또|파히타|부리토|샐러드|브런치|감바스|빠에야|문어|돈카츠|돈까스|돈가스|규카츠|카츠|가라아게|텐동|튀김|오코노미야끼|야끼소바|타코야끼|오뎅|사시미|모둠회|물회|카이센동|사케동|규동|오마카세|후토마키|히츠마부시|장어구이|생선구이|갈치조림|고등어구이|조림|갈비찜|아귀찜|해물찜|찜닭|닭갈비|닭한마리|닭볶음탕|치킨|깐풍기|유린기|라조기|탕수육|꿔바로우|동파육|마파두부|어향가지|멘보샤|북경오리|양꼬치|양갈비|양장피|삼겹살|목살|항정살|가브리살|갈매기살|갈비살|등갈비|돼지갈비|소갈비|왕갈비|LA갈비|갈비|안심|등심|차돌박이|우대갈비|한우|육회|불고기|제육볶음|낙지볶음|주꾸미볶음|주꾸미|보쌈|족발|수육|곱창|막창|대창|순대|떡볶이|김치찜|두부김치|순두부|전복죽|파전|감자전|빈대떡|육전|간장게장|게장|굴비|보리굴비|카레|커리|탄두리|난|팟타이|똠얌꿍|반미|분짜";
const SWEET = "아메리카노|에스프레소|라떼|카푸치노|플랫화이트|콜드브루|드립커피|핸드드립|필터커피|아인슈페너|말차|밀크티|에이드|빙수|케이크|치즈케이크|티라미수|타르트|타르트바|마카롱|휘낭시에|마들렌|스콘|쿠키|크루아상|소금빵|베이글|도넛|크로플|와플|푸딩|젤라또|아이스크림|크림빵|파운드케이크|페이스트리|밤식빵|식빵|바게트|잠봉뵈르|팡도르|브라우니|까눌레|파이|머랭롤|크로플|토스트";
const word = (ends) => new RegExp(`(?<![가-힣A-Za-z])((?:[가-힣]{1,6} )?[가-힣A-Z]{0,8}?(?:${ends}))(?![가-힣])|(?<![가-힣A-Za-z])((?:[가-힣]{1,6} )?[가-힣A-Z]{0,8}?(?:${ends}))(?=(?:과|와|은|는|이|가|을|를|도|의|로|으로|나|이나|까지|부터|처럼|에|만|랑|이랑|류|집|전문점|맛집|등|위주|중심)(?![가-힣]))`, "g");
const MEAL = word(END), CAFE = word(SWEET);
// "트러플 리조또"처럼 앞말까지 메뉴 이름으로 볼 재료와 맛. 다른 앞말("가성비 초밥")은 뗀다.
const FLAVOR = /^(\S*크림|로제|토마토|오일|바질|트러플|버섯|명란|새우|해산물|해물|꽃게|전복|굴|장어|연어|고등어|갈치|문어|낙지|오징어|차돌|한우|소고기|돼지|돼지고기|흑돼지|닭|오리|양고기|치즈|\S*치즈|옥수수|감자|고구마|단호박|대파|네기|들깨|미나리|곤드레|\S*김치|묵은지|명이|된장|간장|고추장|매운|마라|카레|나폴리|마르게리타|고르곤졸라|봉골레|평양|함흥|메밀|비빔|물|모둠\S*|모듬\S*|제철|숙성|블루베리|딸기|레몬|얼그레이|초코|초콜릿|말차|녹차|흑임자|밤|바스크|생크림|바닐라|피스타치오|오렌지|한마리|히레|로스|안심|등심|항정살|가슴살|수제)$/;
export function dishesIn(text, name, cafe) {
  const out = new Map();
  for (const m of text.matchAll(cafe ? CAFE : MEAL)) {
    let d = (m[1] ?? m[2]).trim();
    const [head, tail] = d.split(" ");
    if (tail && !FLAVOR.test(head)) d = tail;
    if (d.length < 2 || name.includes(d) || /^(한우|갈비|안심|등심|튀김|조림|카츠|정식|난|파이|문어|커리|한상|한우|타르트바|식빵|단품|가정식|베이커리|원국밥)$/.test(d) || /점(?:순대|곱창)$|(?<!갈릭|버터|플레인)난$/.test(d)) continue;
    out.set(d, (out.get(d) ?? 0) + 1);
  }
  return out;
}

// 걸리는 재료가 없어도 메뉴를 알 수 있다고 볼 수 있는 말
const DISH = /찌개|된장|청국장|비빔밥|나물|백반|솥밥|덮밥|정식|두부|카레|커피|에스프레소|드립|디저트|말차|녹차|샐러드|리조또|텐동|샤브|전골|전(?=[,\s·])|죽|빙수|로스터|원두/;
const BY_LEAF = { "places-dining-japanese": "일식", "places-dining-korean": "한식", "places-dining-chinese": "중식", "places-dining-western": "양식" };

export function build(results) {
  const map = new Map();
  for (const r of results) {
    const leaf = r.question.slug.split("--")[0];
    for (const a of r.responses) {
      if (a.status !== "ok" || !a.response_text) continue;
      const list = a.entities.filter((e) => !NOT_SHOP.test(e.name)).map((e) => ({ ...e, names: aliases(e.name) }));
      for (const e of list) {
        const id = `${r.region}/${e.id}`;
        if (!map.has(id)) {
          map.set(id, { id: e.id, slug: e.slug, name: e.name, region: r.region, regionName: r.regionName, kinds: new Set(), cuisines: new Set(), ais: new Set(), foods: new Set(), menuKnown: false, prices: new Map(), dishes: new Map(), address: null, naverPlaceId: null, note: "", questions: new Set(), week: r.week_start });
        }
        const p = map.get(id);
        p.kinds.add(leaf === "places-cafes" ? "카페" : "밥집");
        if (BY_LEAF[leaf]) p.cuisines.add(BY_LEAF[leaf]);
        p.ais.add(a.model_id);
        p.questions.add(r.question.slug);
        if (r.week_start > p.week) p.week = r.week_start;
        p.naverPlaceId ??= naverPlace(a.response_text, e.names);
        const others = list.filter((x) => x.id !== e.id).map((x) => x.names.filter((n) => !e.name.includes(n))).filter((x) => x.length);
        for (const s of ["", ...snippets(a.response_text, e.names, others)]) {
          const all = `${e.name} ${s}`;
          for (const [k, re] of Object.entries(FOODS)) if (re.test(all)) p.foods.add(k);
          if (p.foods.size || DISH.test(all)) p.menuKnown = true;
          for (const [d, n] of dishesIn(s, e.name, leaf === "places-cafes")) p.dishes.set(d, (p.dishes.get(d) ?? 0) + n);
          for (const x of prices(s, e.names)) if (p.prices.size < 6) p.prices.set(`${x.item ?? ""}|${x.won}`, x);
          p.address ??= s.match(ADDRESS)?.[0].replace(NOT_ROAD, "") || null;
          if (s.length > p.note.length) p.note = s;
        }
      }
    }
  }
  // 같은 가게가 다른 id로 들어온 경우 합친다
  const merged = new Map();
  for (const p of [...map.values()].sort((a, b) => b.ais.size - a.ais.size)) {
    const same = [...merged.values()].find((q) => q.region === p.region &&
      ((p.naverPlaceId && p.naverPlaceId === q.naverPlaceId) || norm(p.name) === norm(q.name)));
    if (!same) { merged.set(`${p.region}/${p.id}`, p); continue; }
    for (const k of ["kinds", "cuisines", "ais", "foods", "questions"]) for (const v of p[k]) same[k].add(v);
    for (const [k, v] of p.prices) if (same.prices.size < 6) same.prices.set(k, v);
    for (const [d, n] of p.dishes) same.dishes.set(d, (same.dishes.get(d) ?? 0) + n);
    same.menuKnown ||= p.menuKnown;
    same.address ??= p.address;
    same.naverPlaceId ??= p.naverPlaceId;
    if (p.note.length > same.note.length) same.note = p.note;
  }
  return [...merged.values()].map((p) => ({
    ...p,
    kinds: [...p.kinds], cuisines: [...p.cuisines], ais: [...p.ais], aiCount: p.ais.size,
    foods: [...p.foods], prices: [...p.prices.values()], dishes: topDishes(p.dishes), questions: [...p.questions],
  })).sort((a, b) => a.region.localeCompare(b.region) || b.aiCount - a.aiCount || a.name.localeCompare(b.name, "ko"));
}
// 여러 번 나온 메뉴부터 5개. "파스타"와 "봉골레 파스타"가 같이 있으면 자세한 쪽만 남긴다.
const topDishes = (dishes) => [...dishes].filter(([d], i, all) => !all.some(([o], j) => j !== i && (squeeze(o) === squeeze(d) ? j < i : squeeze(o).includes(squeeze(d)))))
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko")).slice(0, 5).map(([d]) => d);
const squeeze = (d) => d.replace(/\s/g, "");
const norm = (n) => n.replace(/\([^)]*\)|\s/g, "").toLowerCase();

async function main() {
  const args = process.argv.slice(2);
  if (!args.includes("--cached")) await download(args);
  const files = (await readdir(RAW)).filter((f) => f.endsWith(".json"));
  const places = build(await Promise.all(files.map(async (f) => JSON.parse(await readFile(`${RAW}/${f}`, "utf8")))));
  await writeFile(OUT, JSON.stringify(places, null, 2));

  const row = (list) => ({ 전체: list.length, 밥집: list.filter((p) => p.kinds.includes("밥집")).length, 카페: list.filter((p) => p.kinds.includes("카페")).length, "AI 2곳 이상": list.filter((p) => p.aiCount > 1).length, 메뉴: list.filter((p) => p.menuKnown).length, 가격: list.filter((p) => p.prices.length).length, 지도링크: list.filter((p) => p.naverPlaceId).length, 주소: list.filter((p) => p.address).length });
  const table = { 합계: row(places) };
  for (const r of new Set(places.map((p) => p.region))) table[r] = row(places.filter((p) => p.region === r));
  console.table(table);
  console.log("저장:", OUT);
}

if (process.argv[1]?.endsWith("collect-places.mjs")) main().catch((e) => { console.error("오류:", e.message); process.exitCode = 1; });
