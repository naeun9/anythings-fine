import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { isRoomId } from "@/lib/room";
import { openRoom } from "@/lib/settle";

/** 제목과 본문이 같은 방을 쓰므로 요청 한 번에 한 번만 읽는다. */
export const loadRoom = cache(async (id: string) => {
  await connection();
  return isRoomId(id) ? openRoom(id) : null;
});
