import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RoomFlow } from "@/components/room-flow";
import { loadRoom, preview } from "./room";

type Props = { params: Promise<{ id: string }> };

export const generateMetadata = async ({ params }: Props) => preview((await params).id, "invite");

async function Loaded({ params }: Props) {
  const room = await loadRoom((await params).id);
  if (!room) notFound();
  return <RoomFlow first={room} />;
}

export default function RoomPage({ params }: Props) {
  return <Suspense fallback={<main className="screen" />}><Loaded params={params} /></Suspense>;
}
