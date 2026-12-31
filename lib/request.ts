import "server-only";
import { createHmac } from "node:crypto";

const LIMIT = 10_000;

/** 요청 본문. 너무 크거나 JSON이 아니면 null */
export async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  if (Number(request.headers.get("content-length") ?? 0) > LIMIT) return null;
  try {
    const text = await request.text();
    if (text.length > LIMIT) return null;
    const body = JSON.parse(text);
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

/** 방을 만든 곳. IP를 그대로 두지 않고, 되돌릴 수 없는 글자로 바꾼다. */
export function makerOf(request: Request) {
  const ip = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
  return createHmac("sha256", process.env.SUPABASE_SECRET_KEY ?? "local").update(ip).digest("hex");
}
