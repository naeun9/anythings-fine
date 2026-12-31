import Link from "next/link";
import { Friends } from "@/components/friends";

export default function Home() {
  return (
    <main className="screen min-h-[max(100svh,640px)]!">
      <span className="logo">아무거나</span>
      <h1 className="title mt-[30px] text-[min(66px,17vw)] leading-[1.12]">다들<br />아무거나래?</h1>
      <p className="mt-[14px] text-lg leading-7">친구들한테 공유하면 날짜부터<br />식당, 카페까지 한 번에 정해드려요</p>
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 isolate h-[384px] overflow-hidden">
        <Friends className="absolute top-0 left-[calc(50%-195px)]" />
        <div className="absolute inset-x-0 bottom-0 h-32 border-t-[5px] border-ink bg-orange" />
      </div>
      <Link href="/new" className="button absolute inset-x-6 bottom-11">약속 잡기</Link>
      <p className="absolute inset-x-0 bottom-[14px] text-center text-sm leading-5">
        출처 <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a>
      </p>
    </main>
  );
}
