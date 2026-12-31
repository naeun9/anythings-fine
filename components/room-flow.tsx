"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { budgetFromNote, freeFromNote, kindsFromNote, readNote, timesIn } from "@/lib/note";
import { BUDGETS, hoursOf, isDevice, isDone, kindsIn, nameText, restoreAnswer, slot, type Answer, type Room } from "@/lib/room";
import { WEEK, date, weekday } from "@/lib/time";
import { BallotBox } from "./ballot-box";
import { BudgetRing, Circle, Cut, Drawn } from "./crayon";
import { Outcome } from "./outcome";
import { Label, Notice, RoomHead, myHostKey, ShareButton, send as request, useInBrowser, useStep } from "./parts";

const EMPTY: Answer = { name: "", free: [], kinds: [], budget: 0, note: "", dropped: [] };

// 내 답은 이 기기에만 저장해 두고 "다시 적기"에서 불러온다.
type Mine = { device: string; answer: Answer; sent: boolean };

function newDevice() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}
function loadMine(room: Room): Mine {
  try {
    const saved = JSON.parse(localStorage.getItem(`room:${room.id}`) ?? "null");
    if (isDevice(saved?.device)) return { device: saved.device, answer: restoreAnswer(saved.answer, room), sent: saved.sent === true };
  } catch {}
  return { device: newDevice(), answer: EMPTY, sent: false };
}
function saveMine(id: string, mine: Mine) {
  try {
    localStorage.setItem(`room:${id}`, JSON.stringify(mine));
  } catch {}
}

export function RoomFlow({ first }: { first: Room }) {
  return useInBrowser() ? <Flow first={first} /> : <main className="screen" />;
}

function Flow({ first }: { first: Room }) {
  const [room, setRoom] = useState(first);
  const [mine, setMine] = useState(() => loadMine(first));
  const [justSent, setJustSent] = useState(false);
  const [state, setState] = useState<"" | "sending" | "failed" | "taken" | "late">("");
  const sending = useRef(false);
  const [step, go] = useStep();
  const { answer } = mine;
  const change = (part: Partial<Answer>) => setMine((m) => ({ ...m, answer: { ...m.answer, ...part } }));
  // 쓰는 도중에도 저장한다. 새로고침해도 이어서 쓰고, 다시 보내도 같은 사람으로 센다.
  useEffect(() => saveMine(first.id, mine), [first.id, mine]);

  const { closed } = room;
  // 정해졌거나, 아무도 답하지 않아 정할 것이 없는 방
  const settled = !!room.result || (closed && !room.answered);
  const writing = step === "time" || step === "taste";
  const waiting = !writing && mine.sent;

  // 기다리는 동안, 그리고 다른 앱에 갔다가 돌아왔을 때 몇 명이 답했는지 다시 물어본다.
  useEffect(() => {
    if (settled && !room.result) return;
    const look = async () => {
      if (document.hidden) return;
      const { status, data } = await request(`/api/rooms/${first.id}`);
      if (status === 200 && data?.id === first.id) setRoom((r) => (data.answered >= r.answered ? data : r));
    };
    // 정해진 뒤에도 방장이 가게를 바꿀 수 있어 가끔 본다.
    const timer = settled ? setInterval(look, 15000) : closed ? setInterval(look, 3000) : waiting ? setInterval(look, 8000) : undefined;
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [waiting, closed, settled, room.result, first.id]);

  // 기다리던 사람에게는 "다 모였다!"를 잠깐 보여준 뒤 봉투를 띄운다. 나중에 들어온 사람은 바로 봉투를 본다.
  const { result } = room;
  const [reveal, setReveal] = useState(!!first.result);
  useEffect(() => {
    if (!result || reveal) return;
    const timer = setTimeout(() => setReveal(true), justSent ? 5000 : 3200);
    return () => clearTimeout(timer);
  }, [result, reveal, justSent]);

  const send = async () => {
    if (sending.current) return;
    // 참고할 것에 쓴 말 때문에 되는 시간이 하나도 안 남았으면 다시 칠하게 한다.
    if (!answer.free.length) return go("time");
    sending.current = true;
    setState("sending");
    const { status, data } = await request(`/api/rooms/${room.id}/answers`, { ...answer, device: mine.device });
    sending.current = false;
    if (status === 404) return window.location.reload();
    if (data?.error === "taken") {
      setState("taken");
      return go("time");
    }
    if ((status !== 200 && status !== 409) || !data?.room) return setState("failed");
    setRoom(data.room);
    if (status === 200) {
      setMine((m) => ({ ...m, sent: true }));
      setJustSent(true);
    }
    setState(status === 200 ? "" : "late");
    go("", true);
  };

  if (result && reveal) return <Outcome room={{ ...room, result }} update={setRoom} />;
  if (closed || waiting) return <Sent room={room} name={justSent ? answer.name : undefined} late={state === "late"} again={() => { setJustSent(false); go("time"); }} />;
  if (step === "taste" && nameText(answer.name, 8)) {
    return <Taste room={room} answer={answer} change={change} back={() => window.history.back()} send={send} state={state} />;
  }
  if (writing) return <Time room={room} answer={answer} change={(part) => { if (part.name !== undefined && state === "taken") setState(""); change(part); }} next={() => go("taste")} taken={state === "taken"} emptied={!!answer.note && !answer.free.length} />;
  if (step === "ask") return <Ask next={() => go("time", true)} />;
  return <Hello next={() => go("ask", true)} />;
}

const wait = (ms: number, time?: number) => ({ "--wait": `${ms}ms`, ...(time && { "--time": `${time}ms` }) }) as React.CSSProperties;

/** 다 보여준 뒤 저절로 넘어간다. 누르면 바로 넘어가고, 다른 앱에 가 있는 동안은 기다린다. */
function useAutoNext(next: () => void, ms: number) {
  const latest = useRef(next);
  useEffect(() => { latest.current = next; });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const start = () => {
      clearTimeout(timer);
      if (!document.hidden) timer = setTimeout(() => latest.current(), ms);
    };
    start();
    document.addEventListener("visibilitychange", start);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", start);
    };
  }, [ms]);
}

function Hello({ next }: { next: () => void }) {
  useAutoNext(next, 5000);
  const lines = ["언제 한번 보자", "조만간 밥 먹자", "다음엔 꼭 보자"];
  return (
    <button type="button" aria-label="다음" onClick={next} className="screen text-left outline-offset-[-6px]!">
      <span className="logo">아무거나</span>
      <span className="my-auto flex flex-col gap-12">
        <span className="flex flex-col gap-3.5 text-[26px] font-extrabold text-[#7A6A1E]">
          {lines.map((text, i) => (
            <span key={text} className="rise-in" style={wait(100 + i * 220, 384)}>
              <span className="relative inline-block">
                {text}
                <Drawn kind={`line-${i + 1}` as "line-1"} wait={1300 + i * 240} time={288} className="top-0 -left-1.5 h-full w-[calc(100%+12px)]" />
              </span>
            </span>
          ))}
        </span>
        <span role="heading" aria-level={1} className="title text-[min(88px,22.5vw)] leading-[1.12]">
          <span className="rise-in inline-block" style={wait(2260, 672)}>이번엔</span><br />
          <span className="rise-in inline-block" style={wait(2480, 672)}>
            <span className="relative inline-block">
              진짜<Drawn kind="ring" wait={3300} time={576} className="-top-1.5 -left-3.5 h-[calc(100%+10px)] w-[calc(100%+34px)]" />
            </span>
          </span><br />
          <span className="rise-in inline-block" style={wait(2700, 672)}>만나자</span>
        </span>
      </span>
    </button>
  );
}

function Ask({ next }: { next: () => void }) {
  useAutoNext(next, 3200);
  return (
    <button type="button" aria-label="바로 입력하기" onClick={next} className="screen text-left outline-offset-[-6px]!">
      <span className="logo">아무거나</span>
      <span role="heading" aria-level={1} className="title my-auto text-[min(84px,21.5vw)] leading-[1.12]">
        <span className="relative mb-[38px] inline-block whitespace-nowrap">
          <span className="rise-in inline-block" style={wait(100)}>이것만</span>
          <Drawn kind="underline" wait={1000} time={384} className="-bottom-[27px] -left-0.5 h-[26px] w-[calc(100%+8px)]" />
          <Drawn kind="star" wait={1400} time={504} className="-top-1 left-[calc(100%+2px)] size-[58px]" />
        </span>
        <br />
        <span className="rise-in inline-block whitespace-nowrap" style={wait(380)}>입력해줘</span>
      </span>
    </button>
  );
}

function Time({ room, answer, change, next, emptied, taken }: { room: Room; answer: Answer; change: (p: Partial<Answer>) => void; next: () => void; emptied: boolean; taken: boolean }) {
  const hours = hoursOf(room);
  const height = Math.min(34, 306 / hours.length);
  const free = new Set(answer.free);
  const brush = useRef<{ id: number; on: boolean; free: Set<string>; last: string } | null>(null);
  const painted = useRef(-Infinity);
  const [missed, setMissed] = useState(emptied);
  const noName = !nameText(answer.name, 8);

  const paint = (e: React.PointerEvent) => {
    const b = brush.current;
    if (!b || b.id !== e.pointerId) return;
    // 표 밖에서 마우스 버튼을 떼고 돌아왔으면 그만 칠한다.
    if (e.pointerType === "mouse" && !e.buttons) return stop(e);
    const key = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-slot]")?.dataset.slot;
    if (!key || key === b.last) return;
    // 빠르게 긁어도 지나친 칸이 남지 않게, 같은 날이면 사이 칸도 칠한다.
    const [day, h] = key.split("T");
    const [lastDay, lastHour] = b.last.split("T");
    const from = lastDay === day ? +lastHour : +h;
    for (let i = Math.min(from, +h); i <= Math.max(from, +h); i++) {
      if (b.on) b.free.add(slot(day, i));
      else b.free.delete(slot(day, i));
    }
    b.last = key;
    change({ free: [...b.free] });
  };
  const start = (e: React.PointerEvent) => {
    if (e.button || brush.current) return;
    const key = (e.target as HTMLElement).closest<HTMLElement>("[data-slot]")?.dataset.slot;
    if (!key) return;
    brush.current = { id: e.pointerId, on: !free.has(key), free: new Set(free), last: "" };
    paint(e);
  };
  const stop = (e: React.PointerEvent) => {
    if (brush.current?.id !== e.pointerId) return;
    brush.current = null;
    painted.current = e.timeStamp;
  };
  const toggleDay = (day: string) => {
    const all = hours.map((h) => slot(day, h));
    const full = all.every((k) => free.has(k));
    all.forEach((k) => (full ? free.delete(k) : free.add(k)));
    change({ free: [...free] });
  };

  return (
    <main className="screen min-h-[max(100svh,660px)]!">
      <RoomHead name={room.name} area={room.area} due={room.due} />
      <div className="mt-10 flex flex-col gap-3">
        <Label text="이름" htmlFor="nick" hint={taken ? "이미 있는 이름이에요" : missed && noName ? "이름을 적어주세요" : ""} alert />
        <input id="nick" value={answer.name} onChange={(e) => change({ name: e.target.value })} maxLength={8} autoComplete="off" className="field h-12" />
      </div>
      <div className="mt-8 flex flex-col gap-3">
        <Label text="되는 시간" hint={missed && !free.size ? "되는 시간을 칠해주세요" : "쭉 긁어서 칠하기"} alert={missed && !free.size} />
        <div className="grid gap-x-1.5" style={{ gridTemplateColumns: `38px repeat(${room.days.length}, minmax(0, 1fr))` }}>
          <div className="pt-[38px] text-sm">{hours.map((h) => <div key={h} style={{ height, lineHeight: `${height}px` }}>{h}시</div>)}</div>
          {room.days.map((day) => {
            const w = WEEK[weekday(day)];
            const full = hours.every((h) => free.has(slot(day, h)));
            return (
              <div key={day} className="overflow-hidden rounded-lg bg-paper">
                <button type="button" aria-label={`${w}요일 ${date(day)}일 전체 ${full ? "지우기" : "칠하기"}`} 
                  // 표를 긁은 직후에는 브라우저가 click을 빠뜨릴 때가 있어, 손가락은 떼는 순간 바로 처리한다.
                  onPointerUp={(e) => {
                    if (e.pointerType === "mouse" || !e.currentTarget.contains(document.elementFromPoint(e.clientX, e.clientY))) return;
                    painted.current = e.timeStamp;
                    toggleDay(day);
                  }}
                  onClick={(e) => { if (e.detail === 0 || e.timeStamp - painted.current > 500) toggleDay(day); }}
                  className={`block h-[38px] w-full font-extrabold whitespace-nowrap ${room.days.length > 3 ? "text-[min(14px,3.7vw)] tracking-[-0.03em]" : "text-[17px]"}`}>
                  {w} {date(day)}일
                </button>
                <div onPointerDown={start} onPointerMove={paint} onPointerUp={stop} onPointerCancel={stop} className="cursor-pointer touch-none select-none">
                  {hours.map((h) => {
                    const key = slot(day, h);
                    const on = free.has(key);
                    return (
                      <button key={key} type="button" data-slot={key} aria-pressed={on} aria-label={`${w}요일 ${date(day)}일 ${h}시`} style={{ height }}
                        // 키보드나 화면 읽기 기능으로 누른 것만. 손으로 칠한 것은 위에서 이미 처리했다.
                        onClick={(e) => { if (e.detail === 0 || e.timeStamp - painted.current > 500) change({ free: on ? answer.free.filter((k) => k !== key) : [...answer.free, key] }); }}
                        className={`block w-full touch-none border-t-[1.5px] border-[#F3D673] transition-colors duration-100 ${on ? "bg-orange" : ""}`} />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-auto pt-4">
        <button type="button" className="button block w-full" onClick={() => (noName || taken || !free.size ? setMissed(true) : next())}>다음</button>
      </div>
    </main>
  );
}

const REEL = 112;

function Taste({ room, answer, change, back, send, state }: { room: Room; answer: Answer; change: (p: Partial<Answer>) => void; back: () => void; send: () => void; state: string }) {
  const reel = useRef<HTMLDivElement>(null);
  const kinds = kindsIn(room.area);
  const { heard, hint } = readNote(answer.note);
  const words = heard.filter((h) => !answer.dropped.includes(h.name));
  const plain = !answer.kinds.length && !answer.budget && !answer.note.trim();

  const roll = (i: number, behavior: ScrollBehavior) => reel.current?.scrollTo({ left: i * REEL, behavior });
  // 다시 들어왔을 때 고른 예산에서 시작한다.
  const startAt = useRef(BUDGETS.indexOf(answer.budget));
  useEffect(() => { if (startAt.current > 0) reel.current?.scrollTo({ left: startAt.current * REEL }); }, []);

  const write = (note: string) => {
    const said = kindsFromNote(note, kinds);
    const budget = budgetFromNote(note);
    const newKinds = said.length > 0 && said.join() !== kindsFromNote(answer.note, kinds).join();
    const newBudget = budget !== null && budget !== budgetFromNote(answer.note);
    change({
      note,
      // 취소한 말은 글에 남아 있는 동안 계속 취소된 채로 둔다.
      dropped: answer.dropped.filter((name) => readNote(note).heard.some((h) => h.name === name)),
      // 시간 이야기가 바뀌었을 때만 반영한다. 직접 칠한 칸을 다시 덮지 않는다.
      ...(timesIn(note) !== timesIn(answer.note) && { free: [...freeFromNote(note, room, new Set(answer.free))] }),
      // 음식 종류와 예산도 글에서 바뀌었을 때만. 직접 고른 것을 덮지 않는다.
      ...(newKinds && { kinds: said }),
      ...(newBudget && { budget }),
    });
    if (newBudget) roll(BUDGETS.indexOf(budget), "smooth");
  };

  return (
    <main className="screen min-h-[max(100svh,600px)]!">
      <RoomHead name={room.name} area={room.area} due={room.due} />
      <div className="my-auto flex flex-col gap-11 pt-9 pb-14">
        <div className="flex flex-col gap-3">
          <Label text="음식 종류" id="want" />
          <div role="group" aria-labelledby="want" className={`flex px-3 ${kinds.length > 1 ? "justify-between" : "gap-8"}`}>
            {["아무거나", ...kinds].map((name, i) => {
              const on = i ? answer.kinds.includes(name) : !answer.kinds.length;
              return (
                <button key={name} type="button" aria-pressed={on} onClick={() => change({ kinds: !i ? [] : on ? answer.kinds.filter((k) => k !== name) : [...answer.kinds, name] })} className={`relative h-11 px-[min(8px,1.8vw)] text-[19px] font-extrabold whitespace-nowrap ${on ? "" : "text-soft"}`}>
                  {name}{on && <Circle />}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <Label text="1인 예산" hint="옆으로 밀기" />
          <div className="relative h-[72px] overflow-hidden rounded-lg bg-paper">
            <div ref={reel} className="reel" onScroll={(e) => {
              const i = Math.max(0, Math.min(BUDGETS.length - 1, Math.round(e.currentTarget.scrollLeft / REEL)));
              if (BUDGETS[i] !== answer.budget) change({ budget: BUDGETS[i] });
            }}>
              {BUDGETS.map((won, i) => (
                <button key={won} type="button" aria-pressed={won === answer.budget} onClick={() => roll(i, "smooth")} className={won === answer.budget ? "" : "text-[#8A7D4E]"}>
                  {won ? (won * 10000).toLocaleString("en-US") : "상관없음"}
                </button>
              ))}
            </div>
            <BudgetRing />
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <Label text="참고할 것" htmlFor="note" />
          <textarea id="note" value={answer.note} onChange={(e) => write(e.target.value)} maxLength={80} rows={3} placeholder={"예시: 새우 알레르기, 오이 싫어,\n어제 마라탕 먹음, 파스타 먹고 싶어"} className="field h-24 resize-none py-[11px]! leading-[1.4]" />
          <div aria-live="polite" className="-mx-2 -mb-12 flex h-9 items-center gap-4 overflow-x-auto overflow-y-hidden px-2 whitespace-nowrap [scrollbar-width:none]">
            {words.map((h) => (
              <button key={h.name} type="button" aria-label={`${h.name} 취소`} onClick={() => change({ dropped: [...answer.dropped, h.name] })} className="relative h-9 flex-none px-0.5 text-base font-extrabold">
                {h.name}{h.cut ? <Cut /> : <Circle />}
              </button>
            ))}
            <span className="text-sm">{hint}</span>
          </div>
        </div>
      </div>
      <Notice text={state === "failed" ? "연결이 잘 안 돼요. 쓴 답은 그대로 있어요" : ""} />
      <div className="flex gap-2">
        <button type="button" className="button quiet w-24" onClick={back}>이전</button>
        <button type="button" className="button flex-1" onClick={send}>
          {state === "sending" ? "보내는 중" : state === "failed" ? "다시 보내기" : plain ? "아무거나로 보내기" : "이렇게 보내기"}
        </button>
      </div>
    </main>
  );
}

function Sent({ room, name, late, again }: { room: Room; name?: string; late: boolean; again: () => void }) {
  const left = room.people - room.answered;
  const open = !room.closed;
  // 이 방을 만든 사람에게는 "나도"라고 하지 않는다.
  const [host] = useState(() => !!myHostKey(room.id));
  return (
    <main className="screen min-h-[max(100svh,600px)]! text-center">
      <RoomHead name={room.name} area={room.area} />
      <div className="stage">
      <BallotBox people={room.people} answered={room.answered} slip={name} burst={isDone(room)} />
      <h1 className={`title ${name ? "rise-in" : ""}`} style={wait(2360, 504)}>{isDone(room) ? "다 모였다!" : open ? "접수 완료!" : "마감!"}</h1>
      <p className={`mt-2.5 text-[17px] leading-normal ${name ? "rise-in" : ""}`} style={wait(2490, 504)}>{late && <>방금 쓴 답은 들어가지 못했어요<br /></>}{!open && !room.answered ? "답한 사람이 없어요" : `${room.people}명 중 ${room.answered}명 답함`}</p>
      </div>
      {!open ? (room.answered ? <div className="h-[54px]" /> : <Link href="/new" className="button quiet">{host ? "새로운 방 만들기" : "나도 방 만들기"}</Link>) : (
        <div className="flex gap-2">
          <button type="button" className="button quiet w-[96px] text-[16px]!" onClick={again}>다시 적기</button>
          <ShareButton id={room.id} path={`/left/${left}`} title={`${room.name} · 이번엔 진짜 만나자`} text={left === 1 ? "마지막 1명에게 공유하기" : `남은 ${left}명에게 공유하기`} className="button flex-1 text-[min(17px,4.4vw)]! whitespace-nowrap" />
        </div>
      )}
      {/* 버튼 자리가 다른 화면과 같도록, 화면 아래 여백 안에 놓는다 */}
      {open && <Link href="/new" className="absolute bottom-0 left-1/2 h-8 -translate-x-1/2 px-6 text-sm leading-8 whitespace-nowrap underline decoration-2 underline-offset-4">{host ? "새로운 방 만들기" : "나도 방 만들기"}</Link>}
    </main>
  );
}
