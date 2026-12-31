"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { dueLabel } from "@/lib/time";

export function Label({ text, hint, alert, htmlFor, id }: { text: string; hint?: string; alert?: boolean; htmlFor?: string; id?: string }) {
  return (
    <div className="flex items-baseline justify-between leading-5">
      {htmlFor ? <label className="label" htmlFor={htmlFor}>{text}</label> : <span className="label" id={id}>{text}</span>}
      <span className="hint" data-alert={!!alert} aria-live="polite">{hint}</span>
    </div>
  );
}

/** 왼쪽 위 모임 이름과 지역, 오른쪽 위 마감 */
export function RoomHead({ name, area, due }: { name: string; area: string; due?: string }) {
  return (
    <div className="flex h-6 items-center justify-between gap-3">
      <div className="h-6 min-w-0 text-left whitespace-nowrap">
        <div className="truncate text-[19px] leading-6 font-extrabold tracking-[-0.02em]">{name}</div>
        <div className="text-sm leading-5 text-[#5F5A48]">{area}</div>
      </div>
      {due && <DueChip due={due} />}
    </div>
  );
}

function DueChip({ due }: { due: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  return <span className="chip" suppressHydrationWarning>{dueLabel(due, now)}</span>;
}

/** 지금 단계를 주소의 # 뒤에 둔다. 휴대폰 뒤로 가기를 누르면 앞 단계로 돌아간다. */
export function useStep() {
  const step = useSyncExternalStore(
    (changed) => {
      const events = ["popstate", "hashchange", "step"];
      events.forEach((e) => window.addEventListener(e, changed));
      return () => events.forEach((e) => window.removeEventListener(e, changed));
    },
    () => window.location.hash.slice(1),
    () => "",
  );
  const go = (next: string, replace = false) => {
    const url = window.location.pathname + (next ? "#" + next : "");
    window.history[replace ? "replaceState" : "pushState"](null, "", url);
    window.dispatchEvent(new Event("step"));
    window.scrollTo(0, 0);
  };
  return [step, go] as const;
}

/** 이 기기에서 만든 방이면 방장 열쇠, 아니면 빈 글. 열쇠가 있어야 정해진 가게를 바꿀 수 있다. */
export function myHostKey(id: string) {
  try {
    return localStorage.getItem(`made:${id}`) ?? "";
  } catch {
    return "";
  }
}
export function rememberMyRoom(id: string, hostKey: string) {
  try {
    localStorage.setItem(`made:${id}`, hostKey);
  } catch {}
}

/** 12초 안에 답이 없으면 포기한다. 화면이 "보내는 중"에서 멈추지 않게 한다. */
export async function send(url: string, body?: unknown) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 12000);
  try {
    const res = await fetch(url, body === undefined ? { signal: stop.signal } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: stop.signal });
    // 와이파이 로그인 페이지처럼 엉뚱한 답이 오면 null
    return { status: res.status, data: await res.json().catch(() => null) };
  } catch {
    return { status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

/** 버튼 바로 위에 띄우는 알림 */
export const Notice = ({ text }: { text: string }) => (
  <p role="alert" className="pb-2 text-center text-sm leading-5 font-bold text-[#B3230F] empty:hidden">{text}</p>
);

const never = () => () => {};
/** 브라우저에서만 아는 값(저장된 답, 지금 시각)을 쓰는 화면은 브라우저에서 그린다. */
export const useInBrowser = () => useSyncExternalStore(never, () => true, () => false);

async function copy(text: string) {
  try {
    return await navigator.clipboard.writeText(text);
  } catch {
    // 카톡 안 브라우저처럼 막혀 있으면 아래 방법으로 복사한다.
  }
  const box = document.createElement("textarea");
  box.value = text;
  box.style.cssText = "position:fixed;opacity:0";
  document.body.append(box);
  box.select();
  const ok = document.execCommand("copy");
  box.remove();
  if (!ok) throw new Error("copy");
}

/** 휴대폰에서는 공유 창을, 공유 창이 없으면 링크를 복사한다. */
export function ShareButton({ id, title, text, className, done, onShared }: { id: string; title: string; text: string; className: string; done?: boolean; onShared?: () => void }) {
  // 누른 횟수. 0이면 아직 복사하지 않은 상태
  const [copied, setCopied] = useState(0);
  const share = async () => {
    const url = `${window.location.origin}/r/${id}${done ? "/done" : ""}`;
    const data = { title, url };
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share(data);
        return onShared?.();
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await copy(url);
      setCopied((n) => n + 1);
      onShared?.();
    } catch {
      window.prompt("이 링크를 복사해주세요", url);
    }
  };
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(0), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <button type="button" className={className} onClick={share} aria-live="polite">
      {copied ? (
        <span key={copied} className="inline-flex items-center justify-center gap-2">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
            <path className="draw" pathLength={1} d="M4 13L10 19L20 5" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" style={{ "--time": "300ms", "--wait": "60ms" } as React.CSSProperties} />
          </svg>
          링크 복사됨!
        </span>
      ) : text}
    </button>
  );
}
