import "./friends.css";

const INK = "#1C1A14";
const line = { stroke: INK, strokeWidth: 5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const mouth = { fill: "none", stroke: INK, strokeWidth: 4.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

// 입은 "아무거나"의 초성 ㅇ, ㅁ, ㄱ, ㄴ
const FRIENDS = [
  {
    view: [8, 134, 96, 166], x: 56, y: 206, size: 0.963, color: "#D42A12",
    hair: <path d="M56 160q-3 -12 -14 -14M57 160q2 -14 14 -16" fill="none" {...line} />,
    body: "M16 300V200A40 40 0 0 1 96 200V300Z",
    mouth: <circle cx="0" cy="12" r="6.5" {...mouth} />,
  },
  {
    view: [99, 90, 90, 210], x: 144, y: 168, size: 0.918, color: "#FFD43B",
    hair: <circle cx="144" cy="112" r="15" fill="#FFD43B" {...line} />,
    body: "M107 300V157A37 37 0 0 1 181 157V300Z",
    mouth: <path d="M-7 7H7V18H-7Z" {...mouth} />,
  },
  {
    view: [185, 150, 104, 150], x: 237, y: 212, size: 1.008, color: "#FFFBEB",
    hair: <path d="M237 172L216 159V185ZM237 172L258 159V185Z" fill="#D42A12" {...line} />,
    body: "M193 300V216A44 44 0 0 1 281 216V300Z",
    mouth: <path d="M-7 8H7V17" {...mouth} />,
  },
  {
    view: [284, 114, 92, 186], x: 330, y: 188, size: 0.941, color: "#FF9440",
    hair: <path d="M310 146q-4 -13 7 -14q4 -11 15 -5q11 -6 14 6q9 3 4 13" fill="#FF9440" {...line} />,
    body: "M292 300V180A38 38 0 0 1 368 180V300Z",
    mouth: <path d="M-7 7V16H8" {...mouth} />,
  },
];

const SAYS = [
  { text: "아무거나", x: 56, y: 122.5, view: [8, 94, 96, 58], tip: [54, 146], bubble: "M31 102H81A15 15 0 0 1 81 132H62L54 144L48 132H31A15 15 0 0 1 31 102Z" },
  { text: "나도", x: 144, y: 62.5, view: [108, 34, 72, 58], tip: [144, 86], bubble: "M132 42H156A15 15 0 0 1 156 72H152L144 84L138 72H132A15 15 0 0 1 132 42Z" },
  { text: "다 좋아", x: 235, y: 130.5, view: [192, 102, 86, 58], tip: [235, 154], bubble: "M216 110H254A15 15 0 0 1 254 140H243L235 152L229 140H216A15 15 0 0 1 216 110Z" },
  { text: "상관없어", x: 330, y: 92.5, view: [282, 64, 96, 58], tip: [326, 116], bubble: "M305 72H355A15 15 0 0 1 355 102H334L326 114L320 102H305A15 15 0 0 1 305 72Z" },
];

// 그림 좌표를 화면 자리로. 넷을 0.9배로 줄여 테이블(y 256)에 맞춘다.
const SIZE = 0.9;
const place = ([x, y, w, h]: number[]) => ({ left: 195 + SIZE * (x - 194), top: 256 + SIZE * (y - 256), width: SIZE * w, height: SIZE * h });
const origin = ([x, y, w, h]: number[], px: number, py: number) => ({ transformOrigin: `${((px - x) / w) * 100}% ${((py - y) / h) * 100}%` });

export function Friends({ className }: { className: string }) {
  return (
    <div aria-hidden="true" className={`friends h-[300px] w-[390px] ${className}`}>
      {FRIENDS.map((f, i) => (
        <div key={i} className={`rise r${i + 1} absolute`} style={place(f.view)}>
          <svg viewBox={f.view.join(" ")} className={`talk t${i + 1} block size-full`} style={origin(f.view, f.x, 256)}>
            {f.hair}
            <path d={f.body} fill={f.color} {...line} />
            <g transform={`translate(${f.x} ${f.y}) scale(${f.size})`}>
              <g className={`look l${i + 1}`}>
                <circle className="eye" cx="-12" cy="-4" r="4.6" fill={INK} />
                <circle className="eye" cx="12" cy="-4" r="4.6" fill={INK} />
              </g>
              <g className={`mouth m${i + 1}`} style={{ transformOrigin: "0px 12px" }}>{f.mouth}</g>
            </g>
          </svg>
        </div>
      ))}
      {SAYS.map((s, i) => (
        <svg key={s.text} viewBox={s.view.join(" ")} className={`say s${i + 1} absolute block`} style={{ ...place(s.view), ...origin(s.view, s.tip[0], s.tip[1]) }}>
          <path d={s.bubble} fill="#FFFBEB" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <text x={s.x} y={s.y} textAnchor="middle" fill={INK} fontWeight="800" fontSize="15" letterSpacing="-0.02em">{s.text}</text>
        </svg>
      ))}
    </div>
  );
}
