import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BallotBox } from "@/components/ballot-box";
import { RoomHead, ShareButton } from "@/components/parts";
import { loadRoom } from "../room";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "모임 개설 완료 · 아무거나", robots: { index: false, follow: false } };

async function Loaded({ params }: Props) {
  const room = await loadRoom((await params).id);
  if (!room) notFound();
  return (
    <main className="screen min-h-[max(100svh,600px)]! text-center">
      <RoomHead name={room.name} area={room.area} due={room.due} />
      <div className="stage">
      <BallotBox people={room.people} answered={room.answered} landing />
      <h1 className="title rise-in" style={{ "--wait": "1560ms", "--time": "504ms" } as React.CSSProperties}>모임 개설 완료!</h1>
      <p className="rise-in mt-2.5 text-[17px] leading-normal" style={{ "--wait": "1700ms", "--time": "504ms" } as React.CSSProperties}>친구들에게 링크를 보내주세요</p>
      </div>
      <div className="flex gap-2">
        <Link href={`/r/${room.id}#time`} className="button quiet w-[118px] text-[17px]!">나도 답하기</Link>
        <ShareButton id={room.id} title={`${room.name} · 이번엔 진짜 만나자`} text="링크 공유하기" className="button flex-1" />
      </div>
    </main>
  );
}

export default function ReadyPage({ params }: Props) {
  return <Suspense fallback={<main className="screen" />}><Loaded params={params} /></Suspense>;
}
