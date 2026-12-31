// data/places.json을 Supabase의 비공개 표에 넣는다.
// npm run push-places
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
if (!url || !key) {
  console.error(".env.local에 SUPABASE_URL과 SUPABASE_SECRET_KEY를 먼저 적어주세요.");
  process.exit(1);
}
const places = JSON.parse(await readFile("data/places.json", "utf8"));
const regions = Map.groupBy(places, (p) => p.region);
const rows = [...regions].map(([region, data]) => ({ region, data, updated_at: new Date().toISOString() }));
const { error } = await createClient(url, key, { auth: { persistSession: false } }).from("places").upsert(rows);
if (error) {
  console.error("넣지 못했습니다:", error.message);
  process.exit(1);
}
for (const r of rows) console.log(r.region, r.data.length + "곳");
console.log("다 넣었습니다.");
