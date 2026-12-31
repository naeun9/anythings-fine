import { useId } from "react";

// 빨간 크레파스 선. 그림은 p5.brush로 미리 그려 public/crayon에 둔다.

type Mark = { src: string; frame: React.CSSProperties; view: string; x: number; y: number; w: number; h: number };

/** 그림은 글자 칸(vw×vh)보다 조금 크다. 그림이 다 들어가는 칸을 따로 잡아야 휴대폰에서 자국이 남지 않는다. */
function mark(src: string, vw: number, vh: number, x: number, y: number, w: number, h: number): Mark {
  const frame = { left: `${(x / vw) * 100}%`, top: `${(y / vh) * 100}%`, width: `${(w / vw) * 100}%`, height: `${(h / vh) * 100}%` };
  return { src: `/crayon/${src}.webp`, frame, view: `${x} ${y} ${w} ${h}`, x, y, w, h };
}

const CUT = mark("cut", 80, 36, -13.3, -10, 106.7, 56);
const BUDGET = mark("budget", 118, 60, -10, -10, 138, 80);

function Paper({ m, className, mask, children }: { m: Mark; className: string; mask?: string; children?: React.ReactNode }) {
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute block ${className}`}>
      <svg viewBox={m.view} preserveAspectRatio="none" className="absolute block max-w-none" style={m.frame}>
        {children}
        <image href={m.src} x={m.x} y={m.y} width={m.w} height={m.h} preserveAspectRatio="none" mask={mask} />
      </svg>
    </span>
  );
}

/** 뺀 말에 긋는 줄 */
export const Cut = () => <Paper m={CUT} className="wipe -left-1 top-0 h-full w-[calc(100%+8px)]" />;
export const BudgetRing = () => <Paper m={BUDGET} className="left-[calc(50%-59px)] top-[6px] h-[60px] w-[118px]" />;

const DRAWN = {
  circle: { m: mark("circle", 80, 36, -10.5, -9.5, 101.1, 54.9), path: "M49 2.8C21 -0.5 3 7 3 17.8C3 28 21 33.8 41 33.8C62 33.8 77 28.5 77 17.8C77 8 59 2.6 35 3", pen: 12 },
  "line-1": { m: mark("line-1", 200, 40, -17.5, -18.1, 235, 76.1), path: "M2 24C60 18 140 22 198 14", pen: 26 },
  "line-2": { m: mark("line-2", 200, 40, -17.5, -18.1, 235, 76.1), path: "M2 16C70 22 130 14 198 24", pen: 26 },
  "line-3": { m: mark("line-3", 200, 40, -17.5, -18.1, 235, 76.1), path: "M2 25C50 20 150 20 198 15", pen: 26 },
  ring: { m: mark("ring", 200, 110, -15.1, -14.1, 230.1, 138.3), path: "M118 5C60 0 6 20 5 56C4 92 52 107 104 105C158 103 196 86 195 52C194 20 146 4 92 9", pen: 26 },
  underline: { m: mark("underline", 220, 26, -13.9, -14, 247.7, 54), path: "M4 9C70 3 150 3 214 7C150 9 80 13 30 21C90 17 140 16 188 18", pen: 24 },
  star: { m: mark("star", 100, 100, -24.1, -24.1, 148.3, 148.3), path: "M24.9 87.2L46.3 23.2Q51 9 55.9 23.2L73.1 73.8Q78 88 65.6 79.5L20.4 48.5Q8 40 23.0 39.5L78.0 37.5Q93 37 81.1 46.1L21.6 91.8", pen: 30 },
};

/** 손으로 긋는 것처럼 나타나는 선 */
export function Drawn({ kind, wait, time, className }: { kind: keyof typeof DRAWN; wait: number; time: number; className: string }) {
  const id = useId();
  const { m, path, pen } = DRAWN[kind];
  return (
    <Paper m={m} className={className} mask={`url(#${id})`}>
      <mask id={id} maskUnits="userSpaceOnUse" x={m.x} y={m.y} width={m.w} height={m.h}>
        <path className="draw" pathLength={1} d={path} fill="none" stroke="#fff" strokeWidth={pen} strokeLinecap="round" strokeLinejoin="round" style={{ "--time": `${time}ms`, "--wait": `${wait}ms` } as React.CSSProperties} />
      </mask>
    </Paper>
  );
}

const AROUND = {
  word: "-left-[9px] -top-[1px] h-[calc(100%+2px)] w-[calc(100%+18px)]",
  tile: "-left-[3px] top-0 h-full w-[calc(100%+6px)]",
  day: "left-[2px] top-[1px] h-[calc(100%-2px)] w-[calc(100%-4px)]",
};

/** 고른 말에 치는 동그라미. 위에서 시작해 왼쪽으로 한 바퀴 돌려 그린다. */
export const Circle = ({ on = "word" }: { on?: keyof typeof AROUND }) => <Drawn kind="circle" wait={0} time={460} className={AROUND[on]} />;
