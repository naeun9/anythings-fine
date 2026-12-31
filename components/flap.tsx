"use client";

import { useLayoutEffect, useRef } from "react";

const INK = "#1C1A14";
const SIDES = {
  // 열린 덮개: 봉투 위로 선 삼각형
  back: { fill: "#BE2912", base: 11, tip: -140, line: (y: number) => `M5 11L171 ${y}L337 11` },
  // 닫힌 덮개: 봉투 앞을 덮은 삼각형
  front: { fill: "#EE4A2F", base: 8, tip: 158, line: (y: number) => `M8 8L171 ${y}L334 8Z` },
};

/**
 * 접히는 덮개. 크기를 줄이는 대신 꼭짓점을 옮겨 매번 새로 그린다. 그래야 접혀도 선 굵기가 같다.
 * vector-effect: non-scaling-stroke로도 굵기는 지킬 수 있지만 아이폰에서 지나간 자리에 선이 남는다.
 */
export function Flap({ side, opening, wait, time }: { side: keyof typeof SIDES; opening?: boolean; wait: number; time: number }) {
  const path = useRef<SVGPathElement>(null);
  const { fill, base, tip, line } = SIDES[side];

  useLayoutEffect(() => {
    const el = path.current!;
    const draw = (t: number) => {
      const eased = opening ? 1 - (1 - t) ** 2 : t * t;
      const up = opening ? eased : 1 - eased;
      el.setAttribute("d", line(base + (tip - base) * up));
      el.style.display = up > 0.01 ? "" : "none";
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return draw(1);
    const start = performance.now();
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, Math.max(0, (performance.now() - start - wait) / time));
      draw(t);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [base, tip, line, opening, wait, time]);

  return (
    <g transform="translate(63 150) scale(.772)">
      <path ref={path} fill={fill} stroke={INK} strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
    </g>
  );
}
