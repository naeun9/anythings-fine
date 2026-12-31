const INK = "#1C1A14";

/** 확정 카드 앞면 그림. 뚜껑 덮은 그릇과 커피잔이 손잡고 서 있다. 카페가 없으면 그릇만. */
export function CardArt({ cafe }: { cafe: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 334 540" className="card-art">
      <rect x="-4" y="352" width="350" height="200" fill="#FF9440" />
      <g transform="translate(167 352) scale(.87) translate(-167 -377)">
        {cafe && <path className="hand" d="M181 300q18 18 37 0" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />}
        <g transform={cafe ? undefined : "translate(63 0)"}>
          <g className="who wa"><path d="M88 322l-7 52h13" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /><path d="M118 322l9 52h13" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /><g transform="translate(14 246) scale(0.64)"><path className="puff" d="M22 -32q-13 -8 -8 -21t-8 -21" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" opacity="0" /><g className="lid"><rect x="118" y="-108" width="44" height="28" rx="12" fill="#FFD43B" stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" /><path d="M22 0C26 -56 78 -86 140 -86C202 -86 254 -56 258 0Z" fill="#FFD43B" stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" /><path d="M62 -34C74 -48 92 -57 112 -61" fill="none" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" /></g>
<path d="M12 8H268C268 100 206 142 140 142C74 142 12 100 12 8Z" fill="#FFFFFF" stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" /><path d="M96 141H184V156H96Z" fill="#FFFFFF" stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" /><rect x="0" y="-6" width="280" height="24" rx="12" fill="#FFFFFF" stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" /><g transform="translate(140 72) scale(1.75)"><circle className="eye" cx="-12" cy="-4" r="4.6" fill={INK} /><circle className="eye" cx="12" cy="-4" r="4.6" fill={INK} /><circle cx="0" cy="12" r="6.5" fill="none" stroke={INK} strokeWidth="4.6" /></g></g></g>
        </g>
        {cafe && (
          <g className="who wb"><path d="M246 324l-6 52h13" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /><path d="M272 324l8 52h13" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /><g transform="translate(203 236) scale(0.86)"><path d="M108 34C150 30 150 92 104 90" fill="none" stroke={INK} strokeWidth="19" /><path d="M108 34C150 30 150 92 104 90" fill="none" stroke="#D42A12" strokeWidth="8" />
<path d="M4 6H116L106 116Q105 126 94 126H26Q15 126 14 116Z" fill="#D42A12" stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" /><ellipse cx="60" cy="6" rx="56" ry="13" fill="#5A3A22" stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" /><path className="steam s1" d="M42 -22q-11 -11 0 -22t0 -22" fill="none" stroke={INK} strokeWidth="5.4" strokeLinecap="round" style={{ transformOrigin: "42px -44px" }} /><path className="steam s2" d="M72 -22q-11 -11 0 -22t0 -22" fill="none" stroke={INK} strokeWidth="5.4" strokeLinecap="round" style={{ transformOrigin: "72px -44px" }} /><rect x="22" y="38" width="76" height="60" rx="30" fill="#FFFBEB" stroke={INK} strokeWidth="4" /><g transform="translate(60 65) scale(1.05)"><circle className="eye" cx="-12" cy="-4" r="4.6" fill={INK} /><circle className="eye" cx="12" cy="-4" r="4.6" fill={INK} /><path d="M-7 7H7V18H-7Z" fill="none" stroke={INK} strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" /></g></g></g>
        )}
      </g>
      <path d="M-6 352H340" stroke={INK} strokeWidth="5" />
      {cafe && <path d="M155 396C163 389.5 174 389.5 186 394M178 385L188 394.5L176.5 401.5" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}
