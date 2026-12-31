import "server-only";
import type { Metadata } from "next";
import { connection } from "next/server";
import { cache } from "react";
import { clock, dayText } from "@/components/card-text";
import { isRoomId } from "@/lib/room";
import { openRoom } from "@/lib/settle";

/** 제목과 본문이 같은 방을 쓰므로 요청 한 번에 한 번만 읽는다. */
export const loadRoom = cache(async (id: string) => {
  await connection();
  return isRoomId(id) ? openRoom(id) : null;
});

/**
 * 카톡 미리보기에 나오는 글. 카톡은 주소마다 미리보기를 기억하므로
 * 초대(/r/방), 남은 인원(/left/3), 결과(/done)의 주소를 나눠야 글이 바뀐다.
 */
export async function preview(id: string, kind: "invite" | "left" | "done"): Promise<Metadata> {
  const room = await loadRoom(id);
  const result = kind === "invite" ? null : room?.result;
  const left = room && kind === "left" && !room.closed ? room.people - room.answered : 0;
  const title = room ? `${room.name} · ${result ? "약속 정해졌다!" : "이번엔 진짜 만나자"}` : "아무거나";
  const description = result ? `${dayText(result.day)} ${clock(result.hour)}` : left === 1 ? "마지막 1명 남았어!" : left > 0 ? `${left}명 남았어!` : "나랑 놀자";
  return { title, description, openGraph: { title, description, images: [result ? "/done.png" : "/opengraph-image.png"] }, robots: { index: false, follow: false } };
}
