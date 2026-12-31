import type { Metadata } from "next";
import { clock, dayText } from "@/components/card-text";
import { loadRoom } from "../room";

export { default } from "../page";

type Props = { params: Promise<{ id: string }> };

/** 결과를 알리는 링크. 카톡은 주소마다 미리보기를 기억해서, 초대 링크와 주소를 나눠야 글이 바뀐다. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const room = await loadRoom((await params).id);
  const result = room?.result;
  const title = room ? `${room.name} · ${result ? "약속 정해졌다!" : "이번엔 진짜 만나자"}` : "아무거나";
  const description = result ? `${dayText(result.day)} ${clock(result.hour)}` : "나랑 놀자";
  return { title, description, openGraph: { title, description, images: [result ? "/done.png" : "/opengraph-image.png"] }, robots: { index: false, follow: false } };
}
