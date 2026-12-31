import { isRoomId } from "@/lib/room";
import { openRoom } from "@/lib/settle";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const room = isRoomId(id) ? await openRoom(id) : null;
  if (!room) return Response.json({ error: "missing" }, { status: 404 });
  return Response.json(room, { headers: { "Cache-Control": "no-store" } });
}
