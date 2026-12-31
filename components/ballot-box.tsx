const INK = "#1C1A14";
const bold = { fill: "none", stroke: INK, strokeWidth: 4.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** 네 글자가 다 모인 얼굴: ㅇ과 ㅁ이 눈, ㄱ이 눈썹, ㄴ이 입 */
export const LetterFace = () => (
  <>
    <g className="box-eyes">
      <circle cx="-13" cy="0" r="5.6" fill={INK} />
      <rect x="8" y="-5.5" width="11" height="11" rx="2" fill={INK} />
    </g>
    <path d="M5 -16H19Q21 -16 21 -12.5" {...bold} />
    <path d="M-7 12V14.5Q-7 17 -4.5 17H8" {...bold} />
  </>
);

const TAG = [34, 34, 34, 30, 24, 20, 17, 15, 13];

// 그림은 선 바깥으로 여유를 둔 칸 안에 그리고, 움직일 때는 칸(div)째로 움직인다.
// 그림이 칸 밖으로 나가면 휴대폰에서 지나간 자리에 선이 남는다.
const VIEW = "75 125 240 205";
const layer = "absolute inset-0 block size-full";

// 다 모였을 때 구멍에서 튀어나오는 종이 조각: 옆으로, 위로, 도는 각도
const BITS = [[-150, 70, -149], [-104, 120, 194], [-122, 98, -136], [-70, 146, 104], [-42, 100, 176], [-22, 190, -107], [16, 150, 205], [44, 184, -135], [66, 106, 155], [92, 160, 180], [118, 84, -199], [152, 110, 98]];
const COLORS = ["#D42A12", "#FFFBEB", "#FF9440", "#FFD43B"];

/** 투표함. slip에 이름을 주면 그 이름이 적힌 쪽지가 들어가고, landing이면 위에서 떨어져 앉고, burst면 종이 조각이 터진다. */
export function BallotBox({ people, answered, slip, landing, burst }: { people: number; answered: number; slip?: string; landing?: boolean; burst?: boolean }) {
  const gap = Math.min(26, 180 / (people - 1));
  const left = 195 - (gap * (people - 1)) / 2;
  const r = people > 8 ? 6.5 : 7.5;
  return (
    <div aria-hidden="true" className={`ballot ${landing || slip ? "making-room" : ""}`} style={{ "--wait": landing ? "1250ms" : "2050ms" } as React.CSSProperties}>
      <div className={`ballot-shadow ${landing ? "landing" : ""}`} />
      <div className={`ballot-move ${landing ? "nodding" : ""}`}>
        <div className={`ballot-move ${landing ? "landing" : slip ? "squishing" : ""}`}>
          <svg viewBox={VIEW} className={layer}>
            <path d="M88 172L112 136H278L302 172Z" fill="#FFD43B" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
            <path d="M134 155H256" stroke={INK} strokeWidth="9" strokeLinecap="round" />
          </svg>
          {slip && (
            <div className="ballot-slip">
              <div className="slip-drop">
                <svg viewBox="75 -20 240 175" className="slip-pop block size-full">
                  <path d="M142 30L244 22L252 146L148 152Z" fill="#FFF8E1" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
                  <path d="M244 22L222 24L225 46L246 44Z" fill="#D42A12" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
                  <text x="196" y="64" textAnchor="middle" fill={INK} fontWeight="900" fontSize={TAG[[...slip].length] ?? 13} letterSpacing="-0.03em" transform="rotate(-4 196 60)">{slip}</text>
                  <path d="M164 88L230 84M166 104L212 101" stroke="#CDBD85" strokeWidth="5" strokeLinecap="round" />
                </svg>
              </div>
            </div>
          )}
          <svg viewBox={VIEW} className={layer}>
            <rect x="88" y="172" width="214" height="142" rx="10" fill="#FFF8E1" stroke={INK} strokeWidth="5" />
            <g transform="translate(193 236) scale(1.15)"><LetterFace /></g>
            {Array.from({ length: people }, (_, i) => {
              const x = left + gap * i;
              const pop = (time: number, wait: number) => ({ transformOrigin: `${x}px 288px`, animation: `slip-pop ${time}ms cubic-bezier(.23,1,.32,1) ${wait}ms both` });
              return (
                <g key={i} stroke={INK} strokeWidth="3.5">
                  <circle cx={x} cy="288" r={r} fill="none" style={landing ? pop(320, 820 + i * 70) : undefined} />
                  {i < answered && <circle cx={x} cy="288" r={r} fill="#D42A12" style={slip !== undefined && i === answered - 1 ? pop(384, 1776) : undefined} />}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
      {burst && BITS.map(([x, up, turn], i) => (
        <span key={i} className="bit" style={{ background: COLORS[i % 4], "--x": `${x}px`, "--up": `${-up}px`, "--turn": `${turn}deg`, "--wait": `${(slip ? 2300 : 200) + (i % 4) * 30}ms` } as React.CSSProperties} />
      ))}
    </div>
  );
}
