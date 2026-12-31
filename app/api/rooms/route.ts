import { makerOf, readBody } from "@/lib/request";
import { newRoomId, readNewRoom } from "@/lib/room";
import { store } from "@/lib/store";

export async function POST(request: Request) {
  const room = readNewRoom(await readBody(request));
  if (!room) return Response.json({ error: "bad" }, { status: 400 });
  const hostKey = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("hex");
  for (let i = 0; i < 3; i++) {
    const id = newRoomId();
    const result = await store().createRoom(id, room, makerOf(request), hostKey);
    if (result === "created") return Response.json({ id, hostKey }, { status: 201 });
    if (result === "busy") return Response.json({ error: "busy" }, { status: 429 });
  }
  return Response.json({ error: "exists" }, { status: 503 });
}
