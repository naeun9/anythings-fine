import "server-only";
import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import path from "node:path";

// 가게 데이터는 이 파일만 안다. 다른 곳에서 받아오게 바꿀 때 여기만 고치면 된다.
// data/places.json은 scripts/collect-places.mjs가 GenRank API에서 받아 만든다. git에는 올리지 않는다.
// 배포한 서버는 npm run push-places로 넣어둔 Supabase 표에서 읽는다.

export type Place = {
  name: string;
  region: string;
  kinds: string[];
  cuisines: string[];
  /** 이 가게를 추천한 AI. "google/gemini-3.5-flash-lite" */
  ais: string[];
  foods: string[];
  menuKnown: boolean;
  prices: { item: string | null; text: string; won: number }[];
  /** 답변에 나온 메뉴 이름. 여러 번 나온 것부터 */
  dishes?: string[];
  address: string | null;
  naverPlaceId: string | null;
  note: string;
  questions: string[];
};

const REGION: Record<string, string> = {
  강남: "seoul-gangnam",
  용산: "seoul-yongsan",
  마포: "seoul-mapo",
  "성수, 왕십리": "seoul-seongdong",
};
const HOUR = 36e5;
const cached = new Map<string, { at: number; places: Place[] }>();

async function load(region: string): Promise<Place[]> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    const all: Place[] = JSON.parse(await readFile(path.join(process.cwd(), "data", "places.json"), "utf8"));
    return all.filter((p) => p.region === region);
  }
  const { data, error } = await createClient(url, key, { auth: { persistSession: false } }).from("places").select("data").eq("region", region).single();
  if (error) throw new Error(`가게 데이터를 읽지 못했습니다: ${error.message}`);
  return data.data;
}

export async function placesIn(area: string): Promise<Place[]> {
  const region = REGION[area];
  const kept = cached.get(region);
  if (kept && Date.now() - kept.at < HOUR) return kept.places;
  const places = await load(region);
  cached.set(region, { at: Date.now(), places });
  return places;
}
