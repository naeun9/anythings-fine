"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Choice, Part, Result } from "@/lib/decide";
import { isDone, type Room } from "@/lib/room";
import { WEEK, weekday } from "@/lib/time";
import { CardArt } from "./card-art";
import { clock, countText, dayText, fit, frontLines } from "./card-text";
import { Drawn } from "./crayon";
import { ClosedEnvelope, OpeningBack, OpeningFront } from "./envelope-art";
import { RoomHead, ShareButton, myHostKey } from "./parts";
import { PlaceInfo } from "./place-info";
import "./result.css";
import { drawCard, keepPhoto } from "./save-card";

type Settled = Room & { result: Result };

const opened = {
  has: (id: string) => {
    try {
      return localStorage.getItem(`opened:${id}`) === "1";
    } catch {
      return false;
    }
  },
  add: (id: string) => {
    try {
      localStorage.setItem(`opened:${id}`, "1");
    } catch {}
  },
};

// 이 기기에서 결과를 알렸거나, 알림 링크(/done)로 들어왔으면 이미 다들 아는 것으로 본다.
const told = {
  has: (id: string) => {
    if (window.location.pathname.endsWith("/done")) return true;
    try {
      return localStorage.getItem(`told:${id}`) === "1";
    } catch {
      return false;
    }
  },
  add: (id: string) => {
    try {
      localStorage.setItem(`told:${id}`, "1");
    } catch {}
  },
};

/** 봉투를 열고 확정 카드를 본다. 한 번 연 사람은 바로 카드를 본다. */
export function Outcome({ room, update }: { room: Settled; update: (room: Room) => void }) {
  const [phase, setPhase] = useState<"sealed" | "opening" | "open">(() => (opened.has(room.id) ? "open" : "sealed"));
  const open = () => {
    opened.add(room.id);
    setPhase("opening");
  };
  return phase === "sealed" ? <Sealed room={room} open={open} /> : <Card room={room} update={update} animate={phase === "opening"} />;
}

const STAGE = 592;
const FOOT = 108;

/** 봉투와 카드는 크기가 정해진 그림이라, 화면에 맞게 통째로 줄이거나 키운다. */
function Stage({ children }: { children: React.ReactNode }) {
  const area = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = area.current!;
    const measure = () => setScale(Math.max(0.5, Math.min(1.15, el.clientWidth / 390, el.clientHeight / STAGE)));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={area} className="absolute inset-x-0 top-0" style={{ bottom: FOOT }}>
      <div className="absolute top-1/2 left-1/2 w-[390px]" style={{ height: STAGE, transform: `translate(-50%, -50%) scale(${scale})` }}>{children}</div>
    </div>
  );
}

function Sealed({ room, open }: { room: Settled; open: () => void }) {
  return (
    <button type="button" onClick={open} aria-label="봉투 열기" className="screen h-svh min-h-0! overflow-hidden outline-offset-[-6px]!">
      <Stage>
        <span className="title sealed-word">{isDone(room) ? "완료!" : "마감!"}</span>
        <span className="title sealed-ask">봉투를 클릭해주세요</span>
        <ClosedEnvelope />
      </Stage>
      <RoomHead name={room.name} area={room.area} />
    </button>
  );
}

function Card({ room, update, animate }: { room: Settled; update: (room: Room) => void; animate: boolean }) {
  const { result } = room;
  const [back, setBack] = useState(false);
  const [saved, setSaved] = useState(false);
  const [photo, setPhoto] = useState("");
  const art = useRef<HTMLDivElement>(null);
  const [hostKey] = useState(() => myHostKey(room.id));
  const [info, setInfo] = useState<Part | null>(null);
  const [known, setKnown] = useState(() => told.has(room.id));
  const lines = frontLines(result, room.people);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 1600);
    return () => clearTimeout(timer);
  }, [saved]);
  useEffect(() => () => URL.revokeObjectURL(photo), [photo]);

  const save = async () => {
    const svg = art.current?.querySelector("svg");
    if (!svg) return;
    try {
      const blob = await drawCard(svg, lines);
      const done = await keepPhoto(blob, room.name);
      if (done === "saved") setSaved(true);
      if (done === "show") setPhoto(URL.createObjectURL(blob));
    } catch (e) {
      console.error(e);
    }
  };

  const title = [room.name, dayText(result.day), clock(result.hour), result.meal?.name].filter(Boolean).join(", ");
  const source = (result.meal ?? result.cafe)?.source;
  return (
    <main className={`screen h-svh min-h-0! overflow-hidden ${animate ? "revealing" : ""}`}>
      <h1 className="sr-only">{title}</h1>
      <Stage>
        {animate && <div className="opening"><OpeningBack /></div>}
        <div className="card-rise">
          <div className="card-flip" style={{ transform: `rotateY(${back ? 180 : 0}deg)` }}>
            <div className="card-face bg-[#FFFBEB]" inert={back} ref={art}>
              <CardArt cafe={!!result.cafe} />
              {lines.map((l, i) => (
                <div key={i} className="absolute whitespace-nowrap tracking-[-0.04em]" style={{ left: l.x, top: l.y, fontSize: l.size, lineHeight: `${l.height}px`, fontWeight: l.weight }}>{l.text}</div>
              ))}
              {/* 가게 이름을 눌러도 정보가 나온다 */}
              {result.meal && <button type="button" aria-label={`${result.meal.name} 정보`} onClick={() => setInfo("meal")} className="absolute top-[368px] left-3 h-[96px]" style={{ width: result.cafe ? 142 : 300 }} />}
              {result.cafe && <button type="button" aria-label={`${result.cafe.name} 정보`} onClick={() => setInfo("cafe")} className="absolute top-[368px] right-2 h-[96px] w-[124px]" />}
              <button type="button" onClick={() => setBack(true)} className="card-chip left-[99px] w-[94px]">자세히 보기</button>
              <button type="button" onClick={save} aria-label={saved ? "저장됨" : "사진으로 저장"} className="card-chip left-[201px] w-[34px]">
                <svg aria-hidden="true" viewBox="0 0 30 30" className="block size-[30px]" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d={saved ? "M9 15.5L13.5 20L21.5 11" : "M15 7V17M10.5 13L15 17.5L19.5 13M8 19V22H22V19"} />
                </svg>
              </button>
            </div>
            <div className="card-face bg-red [transform:rotateY(180deg)]" inert={!back}>
              <Receipt room={room} show={setInfo} />
              <button type="button" onClick={() => setBack(false)} className="card-chip left-[123px] w-[88px] bottom-[44px]!">앞면 보기</button>
            </div>
          </div>
        </div>
        {animate && <div className="opening"><OpeningFront /></div>}
      </Stage>
      <div className="card-foot absolute inset-x-6 bottom-11 flex gap-2">
        <Link href="/new" className="button quiet w-[118px] text-[17px]!">{hostKey ? "새 방 만들기" : "나도 만들기"}</Link>
        <ShareButton id={room.id} path="/done" title={`${room.name} · 약속 정해졌다!`} text={known ? "공유하기" : "다 정해졌다고 알리기"} onShared={() => { told.add(room.id); setKnown(true); }} className="button flex-1 text-[min(19px,4.7vw)]! whitespace-nowrap" />
      </div>
      <p className="card-foot absolute inset-x-0 bottom-[14px] text-center text-sm leading-5">
        출처 <a href={source ? `https://www.genrank.com/ko-kr/q/${source}` : "https://www.genrank.com/ko-kr"} target="_blank" rel="noopener">GenRank.com</a>
      </p>
      {info && result[info] && <PlaceInfo room={room} part={info} hostKey={hostKey} update={update} close={() => setInfo(null)} />}
      {photo && (
        <div role="dialog" aria-modal="true" aria-label="사진 저장" className="absolute inset-0 z-10 flex flex-col bg-ground px-6 pt-[26px] pb-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt={title} className="min-h-0 flex-1 object-contain" />
          <p className="py-4 text-center text-[17px]">사진을 길게 눌러 저장해주세요</p>
          <button type="button" className="button" autoFocus onClick={() => setPhoto("")}>닫기</button>
        </div>
      )}
    </main>
  );
}

const Row = ({ left, right }: { left: React.ReactNode; right: string }) => (
  <div className="flex justify-between gap-3 leading-[27px]"><span className="truncate">{left}</span><span className="flex-none">{right}</span></div>
);

function Receipt({ room, show }: { room: Settled; show: (part: Part) => void }) {
  const r = room.result;
  const shown = r.cuts.slice(0, r.cuts.length > 3 ? 2 : 3);
  return (
    <>
      <div className="receipt">
        <h2 className="text-center text-[22px] leading-8 font-black">결정 영수증</h2>
        <hr />
        <Row left={`${WEEK[weekday(r.day)]}요일 ${clock(r.hour)}`} right={countText(r, room.people)} />
        <Row left={`${room.area} 밥집`} right={`${r.total}곳`} />
        {r.cuts.length > 0 && (
          <div className="my-1 flex items-center justify-between gap-3 leading-7">
            <span className="flex min-w-0 gap-3.5 font-extrabold whitespace-nowrap">
              {shown.map((name, i) => (
                <span key={name} className="relative">{name}<Drawn kind={`line-${(i % 3) + 1}` as "line-1"} wait={0} time={0} className="top-0 -left-1.5 h-full w-[calc(100%+12px)]" /></span>
              ))}
              {r.cuts.length > shown.length && <span className="font-semibold">외 {r.cuts.length - shown.length}</span>}
            </span>
            <span className="flex-none font-extrabold text-[#B3230F]">-{r.cutCount}곳</span>
          </div>
        )}
        {r.rules.length > 0 && <Row left={r.rules.join(", ")} right={`-${r.ruleCount}곳`} />}
        <Row left="남은 집" right={`${r.left}곳`} />
        {r.meal && <Row left="추천한 AI" right={r.meal.ais.join(", ")} />}
        <hr />
        <div className="flex flex-col gap-2">
          {r.meal && <Shop choice={r.meal} show={() => show("meal")} />}
          {r.cafe && <Shop choice={r.cafe} show={() => show("cafe")} />}
        </div>
        <hr />
        <p className="text-center text-sm leading-5 text-[#5F5A48]">{r.allergy ? "못 먹는 음식과 영업시간은 가게에 꼭 확인해주세요" : "영업시간은 방문 전에 확인해주세요"}</p>
      </div>
      <svg aria-hidden="true" viewBox="0 0 304 10" className="absolute top-[511px] left-[15px] h-[10px] w-[304px]">
        <path d={`M0 0${Array.from({ length: 20 }, (_, i) => `L${(i * 15.2 + 7.6).toFixed(1)} 10L${((i + 1) * 15.2).toFixed(1)} 0`).join("")}Z`} fill="#FFFBEB" />
      </svg>
    </>
  );
}

function Shop({ choice, show }: { choice: Choice; show: () => void }) {
  const { size } = fit(choice.name, 196, 23, 1);
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <div className="truncate leading-8 font-black" style={{ fontSize: Math.max(15, size) }}>{choice.name}</div>
        <div className="truncate text-[15px] leading-6 text-[#5F5A48]">{clock(choice.at)}, {choice.kind ?? choice.menu}</div>
      </div>
      <button type="button" aria-label={`${choice.name} 정보`} onClick={show} className="h-11 flex-none rounded-lg border-2 border-ink px-3.5 text-sm font-extrabold">정보</button>
    </div>
  );
}
