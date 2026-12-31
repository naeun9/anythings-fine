import type { Metadata } from "next";
import { MakeRoom } from "@/components/make-room";

export const metadata: Metadata = { title: "약속 잡기 · 아무거나" };

export default function NewRoom() {
  return <MakeRoom />;
}
