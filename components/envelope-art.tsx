import { LetterFace } from "./ballot-box";
import { Flap } from "./flap";

const INK = "#1C1A14";

// 그림 좌표는 시안(390×700)에서 봉투가 놓인 자리다. 칸을 화면보다 크게 잡아 움직여도 칸 밖으로 나가지 않는다.
const VIEW = "-60 -346 510 1500";

/** 편지가 들어가고 얼굴 스티커가 붙는 봉투. 붙은 뒤에는 둥둥 떠서 누르기를 기다린다. */
export const ClosedEnvelope = () => (
  <svg aria-hidden="true" viewBox={VIEW} className="envelope-art">
    
<g style={{ animation: "env-show 360ms cubic-bezier(.23,1,.32,1) 540ms both" }}><ellipse cx="195" cy="384" rx="104" ry="8" fill="#EBCB62" style={{ transformOrigin: "195px 384px", animation: "env-shade 3120ms ease-in-out 2940ms infinite none" }} /></g>
<g style={{ animation: "env-float 3120ms ease-in-out 2940ms infinite none" }}><g style={{ transformOrigin: "195px 352px", animation: "env-squish 408ms ease-out 2436ms none" }}>
<g style={{ animation: "env-slide 552ms cubic-bezier(.23,1,.32,1) 180ms both" }}><g transform="translate(63 150) scale(.772)"><rect x="4" y="4" width="334" height="254" rx="12" fill="#A81F0C" stroke={INK} strokeWidth="7" /></g><Flap side="back" wait={1704} time={180} /></g>
<g style={{ transform: "translateY(110px)", animation: "env-insert 552ms cubic-bezier(.5,0,.4,1) 1080ms both" }}><g style={{ transformOrigin: "195px 112px", animation: "env-pop 408ms cubic-bezier(.23,1,.32,1) 576ms both" }}>
<rect x="100" y="70" width="190" height="84" fill="#FFF8E1" stroke={INK} strokeWidth="4.5" /><path d="M118 94H226M118 114H196M118 134H240" fill="none" stroke="#CDBD85" strokeWidth="5" strokeLinecap="round" /></g></g>
<g style={{ animation: "env-slide 552ms cubic-bezier(.23,1,.32,1) 180ms both" }}><g transform="translate(63 150) scale(.772)"><path d="M5 11L171 158L337 11V246A12 12 0 0 1 326 258H16A12 12 0 0 1 4 246Z" fill="#D42A12" stroke={INK} strokeWidth="7" strokeLinejoin="round" /><path d="M8 252L134 128M334 252L208 128" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" /></g></g>
<Flap side="front" opening wait={1884} time={228} />
<g style={{ transformOrigin: "195px 263px", animation: "env-stamp 240ms ease-in 2220ms both" }}><circle cx="195" cy="263" r="34" fill="#FFFBEB" stroke={INK} strokeWidth="5" /><g transform="translate(194 263) scale(.92)"><LetterFace/></g></g>
<circle cx="195" cy="263" r="40" fill="none" stroke="#FFFBEB" strokeWidth="5" opacity="0" style={{ transformOrigin: "195px 263px", animation: "env-ripple 2040ms ease-out 3780ms infinite none" }} />
<g style={{ animation: "env-up 384ms cubic-bezier(.23,1,.32,1) 3696ms both" }}><g style={{ animation: "env-tap 2040ms ease-in-out 3780ms infinite none" }}><g transform="translate(196 284)"><path d="M20 52V12a8 8 0 0 1 16 0v24l20 5a9 9 0 0 1 7 10l-3 18a12 12 0 0 1 -12 10H30a12 12 0 0 1 -10 -5L6 56a7 7 0 0 1 11 -9z" fill="#FFFBEB" stroke={INK} strokeWidth="5" strokeLinejoin="round" /></g></g></g>
</g></g>
  </svg>
);

/** 열리는 봉투의 뒤쪽. 카드보다 뒤에 놓는다. */
export const OpeningBack = () => (
  <div className="envelope-art envelope-move">
    <svg aria-hidden="true" viewBox={VIEW} className="block size-full"><g transform="translate(63 150) scale(.772)"><rect x="4" y="4" width="334" height="254" rx="12" fill="#A81F0C" stroke={INK} strokeWidth="7" /></g><Flap side="back" opening wait={648} time={288} />
    </svg>
  </div>
);

/** 열리는 봉투의 앞쪽. 스티커가 떨어지고 덮개가 열린다. */
export const OpeningFront = () => (
  <div className="envelope-art envelope-move">
    <svg aria-hidden="true" viewBox={VIEW} className="block size-full"><g transform="translate(63 150) scale(.772)"><path d="M5 11L171 158L337 11V246A12 12 0 0 1 326 258H16A12 12 0 0 1 4 246Z" fill="#D42A12" stroke={INK} strokeWidth="7" strokeLinejoin="round" /><path d="M8 252L134 128M334 252L208 128" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" /></g><Flap side="front" wait={384} time={264} /><defs><clipPath id="keep"><rect x="-140" y="-60" width="140" height="120" /></clipPath><clipPath id="disc"><circle r="36.5" /></clipPath></defs><g style={{ transformOrigin: "190px 258px", animation: "env-fall 860ms linear 330ms both" }}><g transform="translate(195 263) rotate(38)">
<g clipPath="url(#keep)" style={{ animation: "env-foldl 640ms cubic-bezier(.4,0,.4,1) 0ms both" }}><g style={{ animation: "env-foldr 640ms cubic-bezier(.4,0,.4,1) 0ms both" }}><circle r="34" fill="#FFFBEB" stroke={INK} strokeWidth="5" /><g transform="rotate(-38) translate(-1 0) scale(.92)"><LetterFace/></g></g></g>
<g clipPath="url(#keep)" style={{ animation: "env-foldl 640ms cubic-bezier(.4,0,.4,1) 0ms both" }}><g style={{ animation: "env-foldb 640ms cubic-bezier(.4,0,.4,1) 0ms both" }}><circle r="34" fill="#EADFBE" stroke={INK} strokeWidth="5" /></g></g>
<g style={{ animation: "env-foldl 640ms cubic-bezier(.4,0,.4,1) 0ms both" }}><g clipPath="url(#disc)" style={{ animation: "env-foldr 640ms cubic-bezier(.4,0,.4,1) 0ms both" }}><path d="M0 -40V40" stroke={INK} strokeWidth="5" style={{ animation: "env-foldl 640ms cubic-bezier(.4,0,.4,1) 0ms both" }} /></g></g></g></g>
    </svg>
  </div>
);
