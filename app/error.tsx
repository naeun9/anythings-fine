"use client";

export default function ErrorPage() {
  return (
    <main className="screen">
      <span className="logo">아무거나</span>
      <h1 className="title my-auto text-[44px] leading-[1.2]">잠깐 문제가<br />생겼어요</h1>
      <button type="button" className="button" onClick={() => window.location.reload()}>다시 열기</button>
    </main>
  );
}
