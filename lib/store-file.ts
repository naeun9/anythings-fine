import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Result } from "./decide";
import { isClosed, sameName, type Answer, type NewRoom, type Room } from "./room";
import type { Store } from "./store";

// 개발할 때만 쓰는 저장소. data/ 폴더는 git에 올리지 않는다.
type Saved = NewRoom & { hostKey?: string; answers: Record<string, Answer>; result?: Result };
type Db = Record<string, Saved>;

const FILE = path.join(process.cwd(), "data", "rooms.json");
// 화면과 API가 이 파일을 따로 불러와도 같은 줄에 서도록 전역에 둔다.
const line = globalThis as { roomQueue?: Promise<unknown> };

async function read(): Promise<Db> {
  try {
    return JSON.parse(await readFile(FILE, "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw e;
  }
}

async function write(db: Db) {
  await mkdir(path.dirname(FILE), { recursive: true });
  await writeFile(FILE + ".tmp", JSON.stringify(db, null, 1));
  await rename(FILE + ".tmp", FILE);
}

/** 두 명이 동시에 보내도 서로 덮어쓰지 않게 한 번에 하나씩 처리한다. */
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const next = (line.roomQueue ?? Promise.resolve()).then(work);
  line.roomQueue = next.catch(() => {});
  return next;
}

export const fileStore = (): Store => ({
  createRoom: (id, room, _maker, hostKey) =>
    inTurn(async () => {
      const db = await read();
      if (db[id]) return "exists";
      await write({ ...db, [id]: { ...room, hostKey, answers: {} } });
      return "created";
    }),
  getRoom: (id) =>
    inTurn(async () => {
      const saved = (await read())[id];
      if (!saved) return null;
      const { answers, result = null, hostKey: _secret, ...room } = saved;
      void _secret;
      const answered = Object.keys(answers).length;
      return { id, ...room, answered, closed: isClosed({ ...room, answered }), result } satisfies Room;
    }),
  tidy: () => inTurn(async () => Object.keys(await read()).length),
  getAnswers: (id) => inTurn(async () => Object.values((await read())[id]?.answers ?? {})),
  saveResult: (id, result) =>
    inTurn(async () => {
      const db = await read();
      if (db[id].result) return db[id].result;
      db[id].result = result;
      await write(db);
      return result;
    }),
  isHost: (id, hostKey) => inTurn(async () => (await read())[id]?.hostKey === hostKey),
  replaceResult: (id, hostKey, result) =>
    inTurn(async () => {
      const db = await read();
      if (!db[id]?.result || db[id].hostKey !== hostKey) return false;
      db[id].result = result;
      await write(db);
      return true;
    }),
  saveAnswer: (id, device, answer) =>
    inTurn(async () => {
      const db = await read();
      const room = db[id];
      if (!room) return "missing";
      if (isClosed({ ...room, answered: Object.keys(room.answers).length })) return "closed";
      const taken = Object.entries(room.answers).some(([d, a]) => d !== device && sameName(a.name) === sameName(answer.name));
      if (taken) return "taken";
      room.answers[device] = answer;
      await write(db);
      return "saved";
    }),
});
