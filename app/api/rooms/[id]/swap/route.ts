import { readBody } from "@/lib/request";
import { isDevice, isRoomId } from "@/lib/room";
import { swap } from "@/lib/settle";

/** 방장이 밥집이나 카페를 다른 곳으로 바꾼다. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await readBody(request);
  const part = body?.part;
  if (!isRoomId(id) || !isDevice(body?.hostKey) || (part !== "meal" && part !== "cafe")) return Response.json({ error: "bad" }, { status: 400 });
  const room = await swap(id, body.hostKey, part, body.back === true);
  if (room === "denied") return Response.json({ error: "denied" }, { status: 403 });
  if (room === "none") return Response.json({ error: "none" }, { status: 409 });
  return Response.json({ room });
}
