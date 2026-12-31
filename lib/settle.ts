import "server-only";
import { decide, type Part, type Result } from "./decide";
import { placesIn } from "./places";
import type { Room } from "./room";
import { store } from "./store";

/** 방을 읽는다. 답이 끝난 방이면 그때 약속을 정해서 저장한다. */
export async function openRoom(id: string): Promise<Room | null> {
  const db = store();
  const room = await db.getRoom(id);
  if (!room || !room.closed || room.result || !room.answered) return room;
  try {
    const result = decide(room, await db.getAnswers(id), await placesIn(room.area));
    return result ? { ...room, result: await db.saveResult(id, result) } : room;
  } catch (e) {
    // 화면은 "정하는 중"으로 두고 다음에 열 때 다시 정한다.
    console.error("약속을 정하지 못했습니다", id, e);
    return room;
  }
}

/** 밥집이나 카페를 다른 곳으로 바꾼다. back이면 바로 앞에 넘긴 곳으로 돌아간다. */
export async function swap(id: string, hostKey: string, part: Part, back: boolean): Promise<Room | "denied" | "none"> {
  const db = store();
  const room = await db.getRoom(id);
  const now = room?.result?.[part];
  if (!room?.result || !now || !(await db.isHost(id, hostKey))) return "denied";
  const passed: Result["passed"] = room.result.passed ?? { meal: [], cafe: [] };
  if (back && !passed[part].length) return "none";
  const next = { ...passed, [part]: back ? passed[part].slice(0, -1) : [...passed[part], now.name] };
  const result = decide(room, await db.getAnswers(id), await placesIn(room.area), next);
  if (!result?.[part]) return "none";
  return (await db.replaceResult(id, hostKey, result)) ? { ...room, result } : "denied";
}
