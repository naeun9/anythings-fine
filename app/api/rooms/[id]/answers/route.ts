import { isDevice, isRoomId, readAnswer } from "@/lib/room";
import { readBody } from "@/lib/request";
import { openRoom } from "@/lib/settle";
import { store } from "@/lib/store";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await readBody(request);
  const db = store();
  const room = isRoomId(id) ? await db.getRoom(id) : null;
  if (!room) return Response.json({ error: "missing" }, { status: 404 });
  const answer = readAnswer(body, room);
  const device = body?.device;
  if (!answer || !isDevice(device)) return Response.json({ error: "bad" }, { status: 400 });
  const result = await db.saveAnswer(id, device, answer);
  if (result === "missing") return Response.json({ error: "missing" }, { status: 404 });
  if (result === "taken") return Response.json({ error: "taken" }, { status: 409 });
  const latest = await openRoom(id);
  return Response.json({ room: latest }, { status: result === "closed" ? 409 : 200 });
}
