/**
 * Decorative right-hand panel: flowing contour lines in the Wynn green→gold palette
 * (echoes the stripes in the logo mark). Pure SVG, no external assets.
 */
export function LoginArt() {
  const lines = Array.from({ length: 22 }, (_, i) => i);
  return (
    <svg viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden>
      <defs>
        <linearGradient id="la-stroke" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#d8c07a" />
          <stop offset="55%" stopColor="#6a9a3c" />
          <stop offset="100%" stopColor="#0f6b3a" />
        </linearGradient>
        <radialGradient id="la-glow" cx="70%" cy="25%" r="80%">
          <stop offset="0%" stopColor="#1f7a45" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="600" height="800" fill="url(#la-glow)" />
      <g fill="none" stroke="url(#la-stroke)" strokeLinecap="round">
        {lines.map((i) => {
          const o = i * 22;
          return (
            <path
              key={i}
              d={`M ${-80 + o} -40 C ${160 + o * 0.6} ${120 + o * 0.4}, ${-40 + o} ${360 + o * 0.3}, ${220 + o * 0.5} ${520 + o * 0.2} S ${520 - o * 0.2} ${760}, ${660} ${860 - o * 0.5}`}
              strokeWidth={1.1}
              strokeOpacity={0.18 + (i / lines.length) * 0.55}
            />
          );
        })}
      </g>
    </svg>
  );
}
