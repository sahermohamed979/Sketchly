type TrailMotionProps = { layer: "sky" } | { layer: "trail"; x: number; y: number };

const CLOUDS = [
  { x: 58, y: 220, scale: 1 },
  { x: 404, y: 85, scale: 0.73 },
  { x: 837, y: 132, scale: 1.25 },
  { x: 1070, y: 246, scale: 0.7 },
];
const STARS = Array.from({ length: 45 }, (_, index) => ({
  x: (index * 353 + 25) % 1200, y: (index * 113 + 10) % 260, r: 1 + index % 3,
}));

export function TrailMotion(props: TrailMotionProps): React.JSX.Element {
  // Keep the moving artwork aligned with the canvas in both layouts.
  const frame = "trail-art pointer-events-none absolute top-1/2 left-1/2 -translate-1/2 overflow-visible";
  if (props.layer === "sky") {
    return (
      <svg className={frame} viewBox="0 0 1200 550" aria-hidden>
        <defs>
          <linearGradient id="aurora-a" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0" />
            <stop offset="25%" stopColor="#34d399" stopOpacity="0.65" />
            <stop offset="55%" stopColor="#22d3ee" stopOpacity="0.55" />
            <stop offset="82%" stopColor="#a78bfa" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="aurora-b" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#22d3ee" stopOpacity="0" />
            <stop offset="30%" stopColor="#60a5fa" stopOpacity="0.45" />
            <stop offset="65%" stopColor="#34d399" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
          </linearGradient>
          <filter id="aurora-blur" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
        </defs>
        <g className="trail-aurora" filter="url(#aurora-blur)">
          <path
            className="aurora-ribbon-1"
            fill="url(#aurora-a)"
            d="M-80 140 Q180 30 460 110 T1020 70 Q1160 40 1280 105 L1280 210 Q1120 145 960 175 T440 195 Q180 120 -80 220 Z"
          />
          <path
            className="aurora-ribbon-2"
            fill="url(#aurora-b)"
            d="M-40 185 Q260 85 560 155 T1140 115 L1260 175 Q980 230 560 225 T-40 240 Z"
          />
        </g>
        <g className="trail-stars" fill="currentColor">
          {STARS.map(({ x, y, r }) => <circle key={x} cx={x} cy={y} r={r} />)}
          <path className="shooting-star" d="M0 0l92-36-88 41Z" />
        </g>
        {CLOUDS.map(({ x, y, scale }) => (
          <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
            <path className="trail-cloud" strokeWidth="2.5" strokeLinejoin="round"
              d="M0 0 Q-8 -32 30 -26 C36 -72 89 -68 93 -32 Q132 -42 135 1 Q64 4 0 0Z" />
          </g>
        ))}
        <g className="trail-birds" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
          <path d="M496 132l11 7 11-10 M532 112l10 6 9-8 M870 208l10 7 11-10" />
        </g>
      </svg>
    );
  }

  // Let the trail begin at the visitor's campsite.
  const route = `M${props.x + 66} ${props.y + 54} C560 523 817 490 719 451 S538 431 622 365 S597 325 641 270 S583 220 646 153`;
  return (
    <svg className={frame} viewBox="0 0 1200 550" aria-hidden>
      <path className="summit-flag" d="M650 34 Q666 25 684 37 T722 41 L715 71 Q697 78 680 66 T650 66Z"
        stroke="currentColor" strokeWidth="3" strokeLinejoin="round" fill="var(--rose-ink)" />
      <path d={route} fill="none" stroke="var(--primary)" strokeWidth="4" strokeLinecap="round" strokeDasharray="9 13" />
      <path className="trail-progress" d={route} pathLength="100" fill="none" stroke="var(--primary)"
        strokeWidth="5" strokeLinecap="round" strokeDasharray="100 100" />
      <g className="summit-sparks" stroke="var(--rose-ink)" strokeWidth="4" strokeLinecap="round">
        <path d="M633 30l-12-11 M650 17V4 M667 19l8-12" />
      </g>
    </svg>
  );
}
