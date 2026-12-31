import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("Supabase 표와 답 저장", async () => {
  const db = new PGlite();
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
  await db.exec(readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8"));
  await db.exec("set role service_role");
  const seed = (id: string, due: string) => db.query("insert into public.rooms (id,name,area,people,days,from_hour,to_hour,due,host_key) values ($1,'방','용산',2,$2,12,20,now() + $3::interval,'k')", [id, ["2027-01-09"], due]);
  const save = async (id: string, device: string, name = "지수") =>
    (await db.query<{ r: string }>("select public.save_answer($1,$2,$3,$4,$5,$6,$7,$8) r", [id, device, name, ["2027-01-09T18"], ["한식"], 2.5, "", []])).rows[0].r;
  await seed("aaaaaaaa", "1 day");
  await seed("bbbbbbbb", "-1 minute");
  assert.equal(await save("zzzzzzzz", "a"), "missing");
  assert.equal(await save("bbbbbbbb", "a"), "closed");
  assert.equal(await save("aaaaaaaa", "a"), "saved");
  assert.equal(await save("aaaaaaaa", "a", "지수2"), "saved");
  assert.equal(await save("aaaaaaaa", "b", "지수2"), "taken");
  assert.equal(await save("aaaaaaaa", "b"), "saved");
  assert.equal(await save("aaaaaaaa", "c"), "closed");
  const { rows } = await db.query<{ name: string }>("select name from public.answers order by device");
  assert.deepEqual(rows.map((r) => r.name), ["지수2", "지수"]);
  const make = async (id: string, maker = "m") =>
    (await db.query<{ r: string }>("select public.create_room($1,'k',$2,'방','용산',2,$3,12,20,now() + interval '1 day') r", [maker, id, ["2027-01-09"]])).rows[0].r;
  await db.query("insert into public.rooms (id,name,area,people,days,from_hour,to_hour,due,host_key) values ('dddddddd','옛날 방','용산',2,array[current_date - 9],12,20,now() - interval '32 days','k')");
  assert.equal(await make("cccccccc"), "created");
  assert.equal(await make("cccccccc"), "exists");
  assert.equal((await db.query("select 1 from public.rooms where id = 'dddddddd'")).rows.length, 0);
  const letters = "abcdefghijkmnopqrstuvwxyz23456789";
  for (let i = 0; i < 29; i++) assert.equal(await make("eeeeeee" + letters[i]), "created");
  assert.equal(await make("ffffffff"), "busy");
  assert.equal(await make("ffffffff", "other"), "created");
  await db.exec("update public.makers set made_at = now() - interval '61 minutes'");
  assert.equal(await make("gggggggg"), "created");
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`reset role; set role ${role}`);
    await assert.rejects(db.query("select * from public.answers"), /permission denied/);
    await assert.rejects(save("aaaaaaaa", "d"), /permission denied/);
  }
});
