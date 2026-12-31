import { createClient } from "@supabase/supabase-js";
import { isClosed } from "./room";
import type { CreateResult, SaveResult, Store } from "./store";

export function supabaseStore(url: string, key: string): Store {
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    // 데이터베이스가 답이 없으면 8초 뒤에 포기한다.
    global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8000) }) },
  });
  return {
    async createRoom(id, room, maker, hostKey) {
      const { data, error } = await db.rpc("create_room", {
        p_maker: maker,
        p_host: hostKey,
        p_id: id,
        p_name: room.name,
        p_area: room.area,
        p_people: room.people,
        p_days: room.days,
        p_from: room.from,
        p_to: room.to,
        p_due: room.due,
      });
      if (error) throw new Error(error.message);
      return data as CreateResult;
    },
    async getRoom(id) {
      const { data, error } = await db
        .from("rooms")
        .select("id, name, area, people, days, from_hour, to_hour, due, result, answers(count)")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      const answered = (data.answers as unknown as { count: number }[])[0]?.count ?? 0;
      return {
        id: data.id,
        name: data.name,
        area: data.area,
        people: data.people,
        days: data.days,
        from: data.from_hour,
        to: data.to_hour,
        due: new Date(data.due).toISOString(),
        answered,
        closed: isClosed({ people: data.people, due: data.due, answered }),
        result: data.result,
      };
    },
    async tidy() {
      const { data, error } = await db.rpc("tidy");
      if (error) throw new Error(error.message);
      return Number(data);
    },
    async getAnswers(id) {
      // 먼저 보낸 답부터. 순서가 같아야 결과도 같다.
      const { data, error } = await db.from("answers").select("name, free, kinds, budget, note, dropped").eq("room_id", id).order("updated_at");
      if (error) throw new Error(error.message);
      return data.map((a) => ({ ...a, budget: Number(a.budget) }));
    },
    async saveResult(id, result) {
      const { error } = await db.from("rooms").update({ result }).eq("id", id).is("result", null);
      if (error) throw new Error(error.message);
      const { data, error: failed } = await db.from("rooms").select("result").eq("id", id).single();
      if (failed) throw new Error(failed.message);
      return data.result;
    },
    async isHost(id, hostKey) {
      const { data, error } = await db.from("rooms").select("id").eq("id", id).eq("host_key", hostKey).maybeSingle();
      if (error) throw new Error(error.message);
      return !!data;
    },
    async replaceResult(id, hostKey, result) {
      const { data, error } = await db.from("rooms").update({ result }).eq("id", id).eq("host_key", hostKey).not("result", "is", null).select("id");
      if (error) throw new Error(error.message);
      return data.length === 1;
    },
    async saveAnswer(id, device, answer) {
      const { data, error } = await db.rpc("save_answer", {
        p_room: id,
        p_device: device,
        p_name: answer.name,
        p_free: answer.free,
        p_kinds: answer.kinds,
        p_budget: answer.budget,
        p_note: answer.note,
        p_dropped: answer.dropped,
      });
      if (error) throw new Error(error.message);
      return data as SaveResult;
    },
  };
}
