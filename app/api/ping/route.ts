import { connection } from "next/server";
import { store } from "@/lib/store";

/** 하루에 여러 번 불러서 오래된 방을 지운다. 무료 데이터베이스가 쉬고 있다고 멈추는 것도 막는다. */
export async function GET() {
  await connection();
  await store().tidy();
  return Response.json({ ok: true });
}
