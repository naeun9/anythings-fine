"use client";

import { useEffect, useRef, useState } from "react";
import type { Part, Result } from "@/lib/decide";
import type { Room } from "@/lib/room";
import { WEEK, weekday } from "@/lib/time";
import { clock } from "./card-text";
import { send } from "./parts";

/** 가게 정보 팝업. 방장은 여기서 다른 곳을 추천받는다. */
export function PlaceInfo({ room, part, hostKey, update, close }: { room: Room & { result: Result }; part: Part; hostKey: string; update: (room: Room) => void; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<"" | "busy" | "none" | "failed">("");
  const place = room.result[part]!;
  const canBack = !!room.result.passed?.[part]?.length;
  // 예전 방에는 방장 열쇠가 없다
  const host = hostKey.length === 32;

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const swap = async (back: boolean) => {
    if (state === "busy") return;
    setState("busy");
    const { status, data } = await send(`/api/rooms/${room.id}/swap`, { hostKey, part, back });
    if (status === 200 && data?.room) {
      update(data.room);
      setState("");
    } else setState(status === 409 ? "none" : "failed");
  };

  const map = place.naverPlaceId
    ? `https://map.naver.com/p/entry/place/${place.naverPlaceId}`
    : `https://map.naver.com/p/search/${encodeURIComponent(`${place.name} ${room.area.split(",")[0]}`)}`;
  const menus = place.menus ?? [];

  return (
    <dialog ref={dialog} aria-labelledby="place-name" onClose={close} onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }} className="place-info">
      <div key={place.name} className="wipe-in">
        <div className="flex items-start justify-between gap-3">
          <h2 id="place-name" className="pt-1 text-[24px] leading-[30px] font-black tracking-[-0.03em]">{place.name}</h2>
          <button type="button" aria-label="닫기" onClick={() => dialog.current?.close()} className="-mt-1.5 -mr-2 size-11 flex-none">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" className="m-auto block"><path d="M5 5L19 19M19 5L5 19" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" fill="none" /></svg>
          </button>
        </div>
        <p className="mt-2 text-[15px] text-[#5F5A48]">{clock(place.at)}, {place.kind ?? place.menu}</p>
        {place.words && <p className="mt-6 text-base leading-[1.6]">{place.words}</p>}
        <dl className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-[18px] border-t-[3px] border-dashed border-ink pt-6 text-[15px] leading-[1.45]">
          <dt>메뉴</dt>
          <dd className="flex flex-col gap-1.5">
            {menus.map((m) => <span key={m.item} className="flex justify-between gap-3"><span>{m.item}</span><span className="flex-none">{m.price}</span></span>)}
            {!menus.some((m) => m.price) && <span className={menus.length ? "text-sm font-medium text-[#5F5A48]" : ""}>{place.price}</span>}
          </dd>
          <dt>영업시간</dt>
          <dd>{place.hours ? `${WEEK[weekday(room.result.day)]}요일 ${place.hours}` : "영업시간 정보 없음"}</dd>
          {place.address && <><dt>주소</dt><dd>{place.address}</dd></>}
        </dl>
      </div>
      <a href={map} target="_blank" rel="noopener" className="button mt-7 block">지도에서 보기</a>
      {host ? (
        <>
          <button type="button" onClick={() => swap(false)} className="mt-2.5 block h-12 w-full rounded-lg border-2 border-ink text-[17px] font-extrabold">{state === "busy" ? "고르는 중" : "다른 곳 추천받기"}</button>
          <p role="status" className="mt-4 text-center text-sm leading-5 text-[#5F5A48]">
            {state === "none" ? "조건에 맞는 다른 곳이 없어요" : state === "failed" ? "연결이 잘 안 돼요. 다시 눌러주세요" : canBack ? <button type="button" onClick={() => swap(true)} className="px-3 py-1 underline underline-offset-4">바로 전 가게로 되돌리기</button> : "바꾸면 친구들 카드도 같이 바뀌어요"}
          </p>
        </>
      ) : (
        <p className="mt-4 text-center text-sm leading-5 text-[#5F5A48]">다른 곳으로는 방장이 바꿀 수 있어요</p>
      )}
    </dialog>
  );
}
