import Link from "next/link";

export default function NotFound() {
  return (
    <main className="screen">
      <span className="logo">아무거나</span>
      <h1 className="title my-auto text-[44px] leading-[1.2]">없는 방이에요<br />링크를 확인해주세요</h1>
      <Link href="/" className="button">처음으로</Link>
    </main>
  );
}
