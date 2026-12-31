import "server-only";
import { fileStore } from "./store-file";
import { supabaseStore } from "./store-supabase";
import type { Result } from "./decide";
import type { Answer, NewRoom, Room } from "./room";

/** taken: 다른 기기에서 같은 이름으로 이미 답했다. */
export type SaveResult = "saved" | "closed" | "missing" | "taken";
/** exists: 방 주소가 겹쳤다. busy: 한곳에서 방을 너무 많이 만들었다. */
export type CreateResult = "created" | "exists" | "busy";

export type Store = {
  createRoom(id: string, room: NewRoom, maker: string, hostKey: string): Promise<CreateResult>;
  getRoom(id: string): Promise<Room | null>;
  /** 오래된 방을 지우고 남은 방 수를 돌려준다. */
  tidy(): Promise<number>;
  getAnswers(id: string): Promise<Answer[]>;
  /** 처음 저장한 결과만 남는다. 남은 결과를 돌려준다. */
  saveResult(id: string, result: Result): Promise<Result>;
  /** 방장 열쇠가 맞을 때만 결과를 바꾼다. 바꿨으면 true */
  replaceResult(id: string, hostKey: string, result: Result): Promise<boolean>;
  /** 방장이 맞는지 */
  isHost(id: string, hostKey: string): Promise<boolean>;
  /** 같은 기기에서 다시 보내면 전에 보낸 답을 바꾼다. */
  saveAnswer(id: string, device: string, answer: Answer): Promise<SaveResult>;
};

/** Supabase 키가 있으면 Supabase에, 없으면 내 컴퓨터의 data/rooms.json에 저장한다. */
export function store(): Store {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (url && key) return supabaseStore(url, key);
  if (process.env.VERCEL) throw new Error("SUPABASE_URL과 SUPABASE_SECRET_KEY가 필요합니다");
  return fileStore();
}
