"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AREAS, CLOSE, MAX_DAYS, MAX_PEOPLE, MIN_PEOPLE, MONTHS_AHEAD, OPEN } from "@/lib/room";
import { WEEK, addDays, date, hourNow, month, today, weekday } from "@/lib/time";
import { Circle } from "./crayon";
import { Label, Notice, rememberMyRoom, send, useStep } from "./parts";

const range = (a: number, b: number) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);

const Icon = ({ d }: { d: string }) => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" className="m-auto block">
    <path d={d} stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
);

function Select<T extends string | number>({ label, value, options, onPick }: { label: string; value: T; options: { value: T; text: string }[]; onPick: (v: T) => void }) {
  return (
    <div className="relative">
      <select aria-label={label} value={value} onChange={(e) => onPick(options[e.target.selectedIndex].value)} className="field h-11 appearance-none pr-[30px]! text-[16px]! font-extrabold tabular-nums">
        {options.map((o) => <option key={o.value} value={o.value}>{o.text}</option>)}
      </select>
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" className="pointer-events-none absolute top-[15px] right-[14px]">
        <path d="M2.5 5L7 9.5L11.5 5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

type Plan = { name: string; area: string; people: number; days: string[]; from: number; to: number; dueDay: string; dueHour: number };

export function MakeRoom() {
  const [step, go] = useStep();
  const [plan, setPlan] = useState<Plan>({ name: "", area: "", people: 4, days: [], from: 12, to: 20, dueDay: "", dueHour: 21 });
  const set = (part: Partial<Plan>) => setPlan((p) => ({ ...p, ...part }));
  // 새로고침해서 앞에서 고른 것이 사라졌으면 첫 쪽부터
  const lost = step === "when" && !plan.area;
  useEffect(() => { if (lost) go("", true); });
  return step === "when" && !lost ? <When plan={plan} set={set} back={() => window.history.back()} /> : <Who plan={plan} set={set} next={() => go("when")} />;
}

function Who({ plan, set, next }: { plan: Plan; set: (p: Partial<Plan>) => void; next: () => void }) {
  const [missed, setMissed] = useState(false);
  return (
    <main className="screen min-h-[max(100svh,540px)]!">
      <span className="logo">아무거나</span>
      <div className="my-auto flex flex-col gap-11">
        <div className="flex flex-col gap-3">
          <Label text="모임 이름" htmlFor="room" />
          <input id="room" value={plan.name} onChange={(e) => set({ name: e.target.value })} maxLength={12} placeholder="아무거나" autoComplete="off" className="field h-12 font-extrabold placeholder:text-[17px]!" />
        </div>
        <div className="flex flex-col gap-3">
          <Label text="지역" hint={missed && !plan.area ? "지역을 골라주세요" : ""} alert />
          <div role="group" aria-label="지역" className="grid grid-cols-[1fr_1fr_1fr_1.75fr] gap-2">
            {AREAS.map((a) => (
              <button key={a} type="button" aria-pressed={a === plan.area} onClick={() => set({ area: a })} className={`relative h-12 rounded-lg bg-paper text-[min(17px,4.6vw)] font-extrabold whitespace-nowrap ${a === plan.area ? "" : "text-soft"}`}>
                {a}{a === plan.area && <Circle on="tile" />}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span><span className="label">인원</span><span className="hint ml-2">나 포함</span></span>
          <div className="flex h-12 items-center rounded-lg bg-paper">
            <button type="button" aria-label="한 명 줄이기" onClick={() => set({ people: Math.max(MIN_PEOPLE, plan.people - 1) })} className="size-11"><Icon d="M5 12H19" /></button>
            <span aria-live="polite" className="min-w-11 text-center text-[17px] font-extrabold tabular-nums">{plan.people}명</span>
            <button type="button" aria-label="한 명 늘리기" onClick={() => set({ people: Math.min(MAX_PEOPLE, plan.people + 1) })} className="size-11"><Icon d="M5 12H19M12 5V19" /></button>
          </div>
        </div>
      </div>
      <button type="button" className="button" onClick={() => (plan.area ? next() : setMissed(true))}>다음</button>
    </main>
  );
}

function When({ plan, set, back }: { plan: Plan; set: (p: Partial<Plan>) => void; back: () => void }) {
  const router = useRouter();
  const making = useRef(false);
  const [now, setNow] = useState(() => ({ day: today(), hour: hourNow() }));
  const [state, setState] = useState<"" | "full" | "none" | "sending" | "failed" | "busy">("");
  const [passed, setPassed] = useState(false);
  const thisMonth = now.day.slice(0, 7) + "-01";
  // 켜 둔 사이에 자정이 지나 오늘이 된 날짜는 뺀다.
  const days = plan.days.filter((d) => d > now.day);
  const first = [...days].sort()[0];
  const [page, setPage] = useState(first ? first.slice(0, 7) + "-01" : addDays(now.day, 1).slice(0, 7) + "-01");

  // 달력
  const turn = (n: number) => {
    const d = new Date(Date.UTC(+page.slice(0, 4), month(page) - 1 + n, 1));
    return d.toISOString().slice(0, 10);
  };
  const lastMonth = new Date(Date.UTC(+thisMonth.slice(0, 4), month(thisMonth) - 1 + MONTHS_AHEAD, 1)).toISOString().slice(0, 10);
  const lead = weekday(page);
  const size = date(addDays(turn(1), -1));
  const rows = Math.ceil((lead + size) / 7);
  const pick = (iso: string) => {
    if (days.includes(iso)) set({ days: days.filter((d) => d !== iso) });
    else if (days.length < MAX_DAYS) set({ days: [...days, iso] });
    else return setState("full");
    setState("");
  };

  // 마감은 첫 날짜 후보보다 하루 이상 빨라야 한다. 오늘 밤 11시가 지났으면 오늘은 뺀다.
  const start = now.hour < 23 ? now.day : addDays(now.day, 1);
  const end = first ? addDays(first, -1) : addDays(now.day, 14);
  const dues: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) dues.push(d);
  const late = !dues.length;
  const usual = first ? dues[Math.max(0, dues.length - 3)] : dues[Math.min(3, dues.length - 1)];
  const due = dues.includes(plan.dueDay) ? plan.dueDay : usual;
  const hours = range(9, 23).filter((h) => due !== now.day || h > now.hour);
  const dueHour = hours.includes(plan.dueHour) ? plan.dueHour : hours[hours.length - 1];
  const months = [...new Set(dues.map((d) => d.slice(0, 7)))];
  const inMonth = dues.filter((d) => due?.startsWith(d.slice(0, 7)));

  const make = async () => {
    if (!days.length) return setState("none");
    if (late || making.current) return;
    making.current = true;
    setPassed(false);
    setState("sending");
    const { status, data } = await send("/api/rooms", { ...plan, days, dueDay: due, dueHour });
    if (status === 201 && data?.id) {
      rememberMyRoom(data.id, data.hostKey);
      return router.replace(`/r/${data.id}/ready`);
    }
    // 켜 둔 사이에 마감 시각이나 날짜가 지났을 수 있어 지금 시각을 다시 읽는다.
    setNow({ day: today(), hour: hourNow() });
    making.current = false;
    setState(status === 429 ? "busy" : status === 400 ? "" : "failed");
    if (status === 400) setPassed(true);
  };

  return (
    <main className="screen min-h-[max(100svh,640px)]!">
      <span className="logo">아무거나</span>
      <div className="my-auto flex flex-col gap-[26px] py-5">
        <div className="flex flex-col gap-3">
          <Label text="날짜 후보" alert={state === "none" || state === "full"} hint={state === "none" ? "날짜를 골라주세요" : state === "full" ? "5일까지만 가능" : days.length ? `${days.length}일 고름` : "5일까지"} />
          <div className="rounded-lg bg-paper px-1.5 pb-1.5">
            <div className="flex h-10 items-center justify-between">
              <button type="button" aria-label="이전 달" disabled={page <= thisMonth} onClick={() => setPage(turn(-1))} className="h-10 w-11 disabled:opacity-25"><Icon d="M15 5L8 12L15 19" /></button>
              <span aria-live="polite" className="text-[16px] font-extrabold">{page.slice(0, 4)}년 {month(page)}월</span>
              <button type="button" aria-label="다음 달" disabled={page >= lastMonth} onClick={() => setPage(turn(1))} className="h-10 w-11 disabled:opacity-25"><Icon d="M9 5L16 12L9 19" /></button>
            </div>
            <div aria-hidden="true" className="grid grid-cols-7 text-center text-[13px] leading-[18px] text-[#5F5A48]">{WEEK.map((w) => <span key={w}>{w}</span>)}</div>
            <div className="grid grid-cols-7">
              {Array.from({ length: rows * 7 }, (_, k) => {
                const n = k - lead + 1;
                const height = 168 / rows;
                if (n < 1 || n > size) return <span key={k} style={{ height }} />;
                const iso = addDays(page, n - 1);
                const on = days.includes(iso);
                return (
                  <button key={k} type="button" aria-pressed={on} aria-label={`${month(iso)}월 ${n}일 ${WEEK[k % 7]}요일`} disabled={iso <= now.day} onClick={() => pick(iso)} style={{ height }} className={`relative text-[16px] font-extrabold tabular-nums disabled:text-[#C9BC8E] ${on ? "" : "text-soft"}`}>
                    {n}{on && <Circle on="day" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <Label text="약속 시간" />
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center gap-2.5 text-[16px]">
            <Select label="시작 시간" value={plan.from} options={range(OPEN, CLOSE - 1).map((h) => ({ value: h, text: `${h}시` }))} onPick={(from) => set({ from, to: Math.max(plan.to, from + 1) })} />
            <span aria-hidden="true">~</span>
            <Select label="끝 시간" value={plan.to} options={range(plan.from + 1, CLOSE).map((h) => ({ value: h, text: `${h}시` }))} onPick={(to) => set({ to })} />
            <span>까지</span>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <Label text="마감 시간" hint={late ? "날짜 후보를 하루 뒤로 옮겨주세요" : `${WEEK[weekday(due)]}요일`} alert={late} />
          {!late && (
            <div className="grid grid-cols-3 gap-2">
              <Select label="마감 월" value={due.slice(0, 7)} options={months.map((m) => ({ value: m, text: `${month(m)}월` }))} onPick={(m) => { const list = dues.filter((d) => d.startsWith(m)); set({ dueDay: list.find((d) => date(d) === date(due)) ?? list[0] }); }} />
              <Select label="마감 일" value={due} options={inMonth.map((d) => ({ value: d, text: `${date(d)}일` }))} onPick={(dueDay) => set({ dueDay })} />
              <Select label="마감 시간" value={dueHour} options={hours.map((h) => ({ value: h, text: `${h}시` }))} onPick={(h) => set({ dueHour: h })} />
            </div>
          )}
        </div>
      </div>
      <div className="sticky bottom-0 -mx-6 -mb-8 bg-ground px-6 pt-3 pb-8">
        <Notice text={state === "busy" ? "방을 너무 많이 만들었어요. 1시간 뒤에 다시 만들어주세요" : state === "failed" ? "연결이 잘 안 돼요. 다시 눌러주세요" : passed ? "그사이 지난 시간이 있어요. 날짜와 마감을 확인해주세요" : ""} />
        <div className="flex gap-2">
        <button type="button" className="button quiet w-24" onClick={back}>이전</button>
        <button type="button" className="button flex-1" onClick={make}>{state === "sending" ? "만드는 중" : state === "failed" ? "다시 시도하기" : "방 만들기"}</button>
        </div>
      </div>
    </main>
  );
}
