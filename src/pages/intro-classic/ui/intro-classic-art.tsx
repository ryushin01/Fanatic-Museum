/** 인트로의 장식 그래픽(직접 그린 SVG). 모두 화면 낭독기에서 숨깁니다. */

interface ArtProps {
  className?: string;
}

const GOLD = 'currentColor';

/** 화면 가장자리의 이중 테두리와 네 모서리 장식 */
export function Frame({ className }: ArtProps) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 1000 600"
      preserveAspectRatio="none"
    >
      <rect
        x="0.5"
        y="0.5"
        width="999"
        height="599"
        fill="none"
        stroke={GOLD}
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** 모서리 장식 한 개. 네 모서리에 회전해 놓습니다. */
export function Corner({ className }: ArtProps) {
  return (
    <svg className={className} aria-hidden="true" focusable="false" viewBox="0 0 120 120">
      <g fill="none" stroke={GOLD} strokeWidth="2" strokeLinecap="round">
        <path d="M6 112 V30 Q6 6 30 6 H112" />
        <path d="M16 112 V36 Q16 16 36 16 H112" strokeWidth="1" />
        <path d="M30 6 Q44 22 30 36 Q18 26 30 6Z" fill={GOLD} fillOpacity="0.35" />
        <circle cx="112" cy="6" r="3" fill={GOLD} />
        <circle cx="6" cy="112" r="3" fill={GOLD} />
      </g>
    </svg>
  );
}

/** 제목 양옆의 장식선 */
export function Flourish({ className }: ArtProps) {
  return (
    <svg className={className} aria-hidden="true" focusable="false" viewBox="0 0 240 30">
      <g fill="none" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round">
        <path d="M6 15 H120" />
        <path d="M120 15 C132 3 150 3 156 15 C150 27 132 27 120 15Z" />
        <path d="M156 15 C176 0 206 6 218 15 C206 24 176 30 156 15Z" />
        <circle cx="232" cy="15" r="3" fill={GOLD} />
      </g>
    </svg>
  );
}

/** 바닥의 산과 성 실루엣(두 겹) */
export function Skyline({ className }: ArtProps) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 1440 260"
      preserveAspectRatio="xMidYMax slice"
    >
      <path
        fill="#2a1a0d"
        fillOpacity="0.75"
        d="M0 260 V150 L120 110 L210 150 L340 80 L470 140 L560 120 L700 170 L820 100 L960 150 L1090 90 L1230 150 L1340 120 L1440 160 V260Z"
      />
      <path
        fill="#120b06"
        d="M0 260 V205 L40 205 V180 L56 164 L72 180 V205 L130 205 L150 170 L170 205 L260 205 L280 165 L300 205 H420 L440 188 L470 205 H640 V150 L652 130 L664 150 V205 H760 V190 H780 V205 H820 L835 170 L850 205 H1010 V160 H1030 V140 L1042 120 L1054 140 V160 H1074 V205 H1100 V150 H1124 V130 L1136 112 L1148 130 V150 H1172 V205 H1260 L1278 175 L1296 205 H1380 L1400 185 L1420 205 H1440 V260Z"
      />
      <path d="M1136 112 V92 L1164 100 L1136 108" fill="#120b06" />
    </svg>
  );
}

/**
 * 가운데 메달: 겹원 테두리, 둘레를 도는 글자, 박물관 정면(박공·기둥·계단)과 별.
 * 둘레 글자는 문자열을 원 경로를 따라 놓는 textPath입니다.
 */
export function Emblem() {
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label="파나틱 뮤지엄 메달" focusable="false">
      <defs>
        <path
          id="intro-emblem-ring"
          d="M200 200 m-150 0 a150 150 0 1 1 300 0 a150 150 0 1 1 -300 0"
        />
        <radialGradient id="intro-emblem-fill" cx="50%" cy="42%" r="60%">
          <stop offset="0" stopColor="#2b1a0b" />
          <stop offset="1" stopColor="#0d0704" />
        </radialGradient>
      </defs>
      <circle cx="200" cy="200" r="196" fill="#0d0704" stroke={GOLD} strokeWidth="3" />
      <circle
        cx="200"
        cy="200"
        r="186"
        fill="url(#intro-emblem-fill)"
        stroke={GOLD}
        strokeWidth="1"
        strokeDasharray="1 6"
        strokeLinecap="round"
      />
      <circle cx="200" cy="200" r="118" fill="none" stroke={GOLD} strokeWidth="2" />
      <circle cx="200" cy="200" r="112" fill="none" stroke={GOLD} strokeWidth="0.8" />
      <text
        fill={GOLD}
        fontSize="21"
        letterSpacing="5"
        style={{ fontFamily: 'var(--font-intro-label)' }}
      >
        <textPath href="#intro-emblem-ring" startOffset="2%">
          FANATIC MUSEUM ✦ SUBCULTURE ✦ ARCHIVE ✦ NO. 001 – 030 ✦
        </textPath>
      </text>
      <g fill="none" stroke={GOLD} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M120 176 L200 120 L280 176Z" />
        <path d="M136 176 H264" />
        <path d="M144 184 V250 M172 184 V250 M200 184 V250 M228 184 V250 M256 184 V250" />
        <path d="M128 258 H272 M118 270 H282 M108 282 H292" />
        <circle cx="200" cy="154" r="9" strokeWidth="2" />
      </g>
      <path
        d="M200 70 L206 90 L226 96 L206 102 L200 124 L194 102 L174 96 L194 90Z"
        fill={GOLD}
        transform="translate(0 6) scale(1)"
      />
      <path d="M200 322 l4 8 l8 4 l-8 4 l-4 8 l-4 -8 l-8 -4 l8 -4Z" fill={GOLD} fillOpacity="0.8" />
    </svg>
  );
}
