/**
 * A face that answers mood and energy: the mouth and brows follow mood, the
 * eyes follow energy. Values run 1–5 and may be fractional while a slider moves;
 * 0 means not noted yet.
 */
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const SKIN: number[][] = [[176, 190, 204], [201, 205, 200], [243, 226, 181], [247, 207, 120], [250, 190, 92]];

export function faceColour(mood: number) {
  if (!mood) return "rgb(236,231,218)";
  const x = Math.max(1, Math.min(5, mood)) - 1, i = Math.min(3, Math.floor(x));
  const c = mix(SKIN[i], SKIN[i + 1], x - i);
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function Face({ mood, energy, size = 84, label }: { mood: number; energy: number; size?: number; label?: string }) {
  const noted = mood > 0 || energy > 0;
  const m = mood || 3, e = energy || 3;
  const curve = (m - 3) * 7.5;
  const mouthW = 12 + (m - 1) * 1.2;
  const eyeRy = 1.1 + (e - 1) * 1.05, eyeRx = 3.4 + (e - 1) * 0.15;
  const lid = Math.max(0, (2.6 - e) / 1.6);
  const inner = 33 - (3 - m) * 1.8, outer = 35 + (3 - m) * 0.6 - (e - 3) * 0.5;
  const blush = Math.max(0, (m - 3.2) / 1.8);
  const tilt = (3 - e) * 1.2;
  return (
    <svg role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} width={size} height={size} viewBox="0 0 96 96" style={{ flex: "none", overflow: "visible" }}>
      <g style={{ transform: `rotate(${tilt}deg)`, transformOrigin: "48px 60px", transition: "transform .4s" }}>
        <circle cx="48" cy="48" r="40" fill={faceColour(mood)} stroke={noted ? "rgba(42,33,18,0.18)" : "rgba(42,33,18,0.25)"} strokeWidth="2" strokeDasharray={noted ? undefined : "4 5"} style={{ transition: "fill .3s" }} />
        <circle cx="30" cy="58" r="7" fill="#f08a6b" opacity={0.55 * blush} />
        <circle cx="66" cy="58" r="7" fill="#f08a6b" opacity={0.55 * blush} />
        <path d={`M27 ${outer} Q34 ${inner - 3} 41 ${inner}`} fill="none" stroke="#3b2e14" strokeWidth="2.6" strokeLinecap="round" opacity={noted ? 0.85 : 0.35} />
        <path d={`M69 ${outer} Q62 ${inner - 3} 55 ${inner}`} fill="none" stroke="#3b2e14" strokeWidth="2.6" strokeLinecap="round" opacity={noted ? 0.85 : 0.35} />
        {[35, 61].map((x) => (
          <g key={x} opacity={noted ? 1 : 0.4}>
            <ellipse cx={x} cy="45" rx={eyeRx} ry={eyeRy} fill="#2a2112" />
            {e >= 3.6 && <circle cx={x + 1.3} cy={45 - eyeRy * 0.45} r={0.9 + (e - 3.6)} fill="#fff" />}
            {lid > 0 && <path d={`M${x - 5.5} ${45 - 1} Q${x} ${45 - 1 + lid * 3} ${x + 5.5} ${45 - 1}`} fill="none" stroke="#2a2112" strokeWidth="2.2" strokeLinecap="round" />}
          </g>
        ))}
        <path d={`M${48 - mouthW} 64 Q48 ${64 + curve} ${48 + mouthW} 64`} fill={m > 3.8 ? "#8a3b2a" : "none"} fillOpacity={m > 3.8 ? Math.min(1, (m - 3.8) * 1.2) : 0} stroke="#2a2112" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" opacity={noted ? 1 : 0.35} />
        {noted && m < 1.6 && <path d="M70 52 q-3 6 0 8 q3 -2 0 -8z" fill="#7fb3d5" opacity={(1.6 - m) / 0.6} />}
      </g>
      {noted && e < 1.7 && <text x="80" y="18" fontSize="13" fontWeight="700" fill="#8a7a5c" opacity={(1.7 - e) / 0.7}>z<tspan dx="1" dy="-6" fontSize="10">z</tspan></text>}
    </svg>
  );
}
