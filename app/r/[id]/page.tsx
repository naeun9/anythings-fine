import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RoomFlow } from "@/components/room-flow";
import { loadRoom } from "./room";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const room = await loadRoom((await params).id);
  const title = room ? `${room.name} · 이번엔 진짜 만나자` : "아무거나";
  const description = "나랑 놀자";
  return { title, description, openGraph: { title, description, images: ["/opengraph-image.png"] }, robots: { index: false, follow: false } };
}

async function Loaded({ params }: Props) {
  const room = await loadRoom((await params).id);
  if (!room) notFound();
  return <RoomFlow first={room} />;
}

export default function RoomPage({ params }: Props) {
  return <Suspense fallback={<main className="screen" />}><Loaded params={params} /></Suspense>;
}
