import type { ReactNode } from 'react';
import type { Fitting } from '../lib/geometry';

/* ---------- small drawing helpers (technical-drawing style, like the reference) ---------- */
const INK = '#111';
const T = { fontFamily: 'Arial, Helvetica, sans-serif', fontSize: 30, fill: INK } as const;

function Arrow({ x, y, deg }: { x: number; y: number; deg: number }) {
  // hollow arrow head whose tip is at (x,y) and which points along `deg`
  return <path d="M0 0 L-24 -7 L-24 7 Z" transform={`translate(${x} ${y}) rotate(${deg})`} fill="#fff" stroke={INK} strokeWidth={1.4} />;
}
function Dim({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  const deg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return <g><line x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth={1.4} /><Arrow x={x1} y={y1} deg={deg + 180} /><Arrow x={x2} y={y2} deg={deg} /></g>;
}
const L = (x1: number, y1: number, x2: number, y2: number, w = 1.4, dash?: string) =>
  <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth={w} strokeDasharray={dash} />;
const Txt = ({ x, y, rot, children }: { x: number; y: number; rot?: number; children: ReactNode }) =>
  <text x={x} y={y} {...T} textAnchor="middle" transform={rot ? `rotate(${rot} ${x} ${y})` : undefined}>{children}</text>;

const THICK = 3.6, DASHDOT = '38 9 6 9', DASH = '22 14';

/* ----------------------------------------------------------------- straight */
function Straight() {
  const cx = 344, R = 123, rb = 120, axisY = 806;
  const pts: string[] = [];
  for (let i = 0; i <= 40; i++) { const x = -rb + (2 * rb * i) / 40, z = Math.sqrt(R * R - rb * rb + x * x); pts.push(`${(cx + x).toFixed(1)},${(axisY - z).toFixed(1)}`); }
  return <svg viewBox="30 495 700 450" role="img" aria-label="Wolf mouth straight: dimensions D, d, h and E">
    {/* branch */}
    {L(221, 548, 221, 684, THICK)}{L(230, 548, 230, 684, 1.6)}{L(466, 548, 466, 684, THICK)}{L(221, 548, 466, 548, THICK)}
    {/* main pipe */}
    {L(88, 684, 221, 684, THICK)}{L(466, 684, 598, 684, THICK)}{L(88, 930, 598, 930, THICK)}
    {L(88, 684, 88, 930, THICK)}{L(95, 684, 95, 930, 1.6)}{L(598, 684, 598, 930, THICK)}{L(591, 684, 591, 930, 1.6)}
    <polyline points={pts.join(' ')} fill="none" stroke={INK} strokeWidth={THICK} strokeLinejoin="round" />
    {/* centre lines */}
    {L(78, axisY, 690, axisY, 1.4, DASHDOT)}{L(cx, 540, cx, 684, 1.4, DASHDOT)}
    {/* d */}
    {L(221, 548, 221, 526)}{L(466, 548, 466, 526)}<Dim x1={221} y1={536} x2={466} y2={536} /><Txt x={cx} y={518}>d</Txt>
    {/* E */}
    {L(140, 590, 197, 590)}<Arrow x={221} y={590} deg={0} />{L(254, 590, 312, 590)}<Arrow x={230} y={590} deg={180} /><Txt x={157} y={572}>E</Txt>
    {/* h */}
    {L(466, 549, 690, 549)}<Dim x1={673} y1={549} x2={673} y2={axisY} /><Txt x={650} y={677} rot={-90}>h</Txt>
    {/* D */}
    {L(60, 684, 88, 684)}{L(60, 930, 88, 930)}<Dim x1={72} y1={684} x2={72} y2={930} /><Txt x={50} y={806} rot={-90}>D</Txt>
  </svg>;
}

/* ----------------------------------------------------------------- inclined */
function Inclined() {
  const ax = 285, ay = 877, rr = 365, a = Math.PI / 4;
  const arcEnd = [ax + rr * Math.cos(a), ay - rr * Math.sin(a)];
  return <svg viewBox="30 440 700 580" role="img" aria-label="Wolf mouth inclined: dimensions D, d, h, E and angle alpha">
    {/* main pipe */}
    {L(95, 762, 242, 762, THICK)}{L(568, 762, 670, 762, THICK)}{L(95, 993, 670, 993, THICK)}
    {L(95, 762, 95, 993, THICK)}{L(102, 762, 102, 993, 1.6)}{L(670, 762, 670, 993, THICK)}{L(663, 762, 663, 993, 1.6)}
    {/* branch */}
    {L(242, 762, 493, 507, THICK)}{L(249, 769, 500, 514, 1.6)}{L(493, 507, 660, 668, THICK)}{L(660, 668, 568, 760, THICK)}
    <path d="M242 762 C262 812 288 852 316 852 C402 850 500 796 568 760" fill="none" stroke={INK} strokeWidth={THICK} strokeLinecap="round" />
    {/* centre lines */}
    {L(85, ay, 680, ay, 1.4, DASHDOT)}{L(ax, ay, 592, 570, 1.4, DASH)}
    {/* h */}
    {L(520, 587, 582, 587)}<Dim x1={525} y1={587} x2={525} y2={ay} /><Txt x={503} y={735} rot={-90}>h</Txt>
    {/* alpha */}
    <path d={`M${ax + rr} ${ay} A${rr} ${rr} 0 0 0 ${arcEnd[0]} ${arcEnd[1]}`} fill="none" stroke={INK} strokeWidth={1.4} />
    <Arrow x={ax + rr} y={ay - 2} deg={90} /><Arrow x={arcEnd[0]} y={arcEnd[1]} deg={-135} /><Txt x={642} y={742}>α</Txt>
    {/* d (along the end face) */}
    {L(493, 507, 520, 480)}{L(660, 668, 690, 640)}<Dim x1={510} y1={490} x2={680} y2={650} /><Txt x={618} y={548} rot={45}>d</Txt>
    {/* E */}
    <Dim x1={470} y1={500} x2={496} y2={525} /><Txt x={470} y={475} rot={45}>E</Txt>
    {/* D */}
    {L(60, 762, 95, 762)}{L(60, 993, 95, 993)}<Dim x1={72} y1={762} x2={72} y2={993} /><Txt x={50} y={877} rot={-90}>D</Txt>
  </svg>;
}

/* -------------------------------------------------------------- rect → round */
function RectRound() {
  const cx = 346, N = 12, n = N / 4, rho = 78;
  const ang = (j: number) => (2 * Math.PI * j) / N;
  const cornersPlan: [number, number][] = [[500, 757], [192, 757], [192, 965], [500, 965]]; // TR, TL, BL, BR  (screen)
  const cornersBase: [number, number][] = [[500, 738], [192, 738], [192, 738], [500, 738]];
  const cyPlan = 861;
  const plan = (j: number): [number, number] => [cx + rho * Math.cos(ang(j)), cyPlan - rho * Math.sin(ang(j))];
  const polygon = Array.from({ length: N + 1 }, (_, j) => plan(j).join(',')).join(' ');
  const fan: ReactNode[] = [];
  for (let k = 0; k < 4; k++) for (let j = k * n; j <= (k + 1) * n; j++) {
    const [px, py] = plan(j);
    fan.push(<line key={`p${k}-${j}`} x1={cornersPlan[k][0]} y1={cornersPlan[k][1]} x2={px} y2={py} stroke={INK} strokeWidth={1.5} />);
    const tx = cx + rho * Math.cos(ang(j));
    fan.push(<line key={`e${k}-${j}`} x1={cornersBase[k][0]} y1={cornersBase[k][1]} x2={tx} y2={485} stroke={INK} strokeWidth={1.2} />);
  }
  return <svg viewBox="150 422 460 612" role="img" aria-label="Rectangle to round: dimensions D, h, A, B and E">
    {/* elevation */}
    {fan.filter((_, i) => i % 2 === 1)}
    {L(192, 738, 268, 485, THICK)}{L(500, 738, 424, 485, THICK)}{L(268, 485, 424, 485, THICK)}{L(192, 738, 500, 738, THICK)}
    {L(cx, 470, cx, 738, 1.4, DASHDOT)}
    {/* plan */}
    <rect x={192} y={757} width={308} height={208} fill="none" stroke={INK} strokeWidth={THICK} />
    {fan.filter((_, i) => i % 2 === 0)}
    <polygon points={polygon} fill="#fff" stroke={INK} strokeWidth={THICK} />
    {L(cx, 745, cx, 985, 1.4, DASHDOT)}{L(180, cyPlan, 515, cyPlan, 1.4, DASHDOT)}
    {/* D */}
    {L(268, 485, 268, 462)}{L(424, 485, 424, 462)}<Dim x1={268} y1={472} x2={424} y2={472} /><Txt x={cx} y={458}>D</Txt>
    {/* h */}
    {L(424, 485, 548, 485)}{L(500, 738, 548, 738)}<Dim x1={535} y1={485} x2={535} y2={738} /><Txt x={558} y={620} rot={-90}>h</Txt>
    {/* B */}
    {L(500, 757, 560, 757)}{L(500, 965, 560, 965)}<Dim x1={548} y1={757} x2={548} y2={965} /><Txt x={572} y={870} rot={-90}>B</Txt>
    {/* A */}
    {L(192, 965, 192, 1010)}{L(500, 965, 500, 1010)}<Dim x1={192} y1={998} x2={500} y2={998} /><Txt x={cx} y={1024}>A</Txt>
    {/* E */}
    <Dim x1={262} y1={792} x2={290} y2={826} /><Txt x={318} y={826} rot={50}>E</Txt>
  </svg>;
}

export function FittingDiagram({ kind }: { kind: Fitting }) {
  return <div className="diagram">{kind === 'straight' ? <Straight /> : kind === 'inclined' ? <Inclined /> : <RectRound />}</div>;
}

/* ------------------------------------------------------- catalogue thumbnails */
export type ThumbKind = 'tee' | 'inclined' | 'rect' | 'hat' | 'flange' | 'elbow' | 'cone' | 'eccwolf' | 'eccrect' | 'shift' | 'bif';

export function Thumb({ kind }: { kind: ThumbKind }) {
  const id = `m-${kind}`, dk = `d-${kind}`;
  const defs = <defs>
    <linearGradient id={id} x1="0" x2="1"><stop offset="0" stopColor="#8d9093" /><stop offset=".35" stopColor="#e9eaeb" /><stop offset=".6" stopColor="#b3b6b9" /><stop offset="1" stopColor="#6f7377" /></linearGradient>
    <linearGradient id={dk} x1="0" x2="1"><stop offset="0" stopColor="#4d5054" /><stop offset=".5" stopColor="#8b8f93" /><stop offset="1" stopColor="#3f4246" /></linearGradient>
  </defs>;
  const m = `url(#${id})`, d = `url(#${dk})`;
  let body: ReactNode;
  switch (kind) {
    case 'tee': case 'eccwolf': {
      const off = kind === 'eccwolf' ? 14 : 0;
      body = <>
        <path d="M18 62 L18 100 A12 18 0 0 0 18 62Z" fill="#4b4e52" />
        <rect x="18" y="58" width="112" height="46" fill={m} /><ellipse cx="18" cy="81" rx="13" ry="23" fill="#34373a" /><ellipse cx="130" cy="81" rx="13" ry="23" fill="#9a9da0" />
        <rect x={56 + off} y="22" width="40" height="52" fill={m} /><ellipse cx={76 + off} cy="22" rx="20" ry="8" fill="#3c3f43" /><ellipse cx={76 + off} cy="22" rx="16" ry="5.5" fill="#25282b" />
        <path d={`M${56 + off} 72 Q${76 + off} 92 ${96 + off} 72`} fill="none" stroke="#b3203a" strokeWidth="1.6" /></>;
      break;
    }
    case 'inclined':
      body = <>
        <rect x="14" y="62" width="104" height="44" fill={m} /><ellipse cx="14" cy="84" rx="12" ry="22" fill="#34373a" /><ellipse cx="118" cy="84" rx="12" ry="22" fill="#9a9da0" />
        <g transform="rotate(32 72 70)"><rect x="52" y="12" width="36" height="62" fill={m} /><ellipse cx="70" cy="12" rx="18" ry="7" fill="#e6e7e8" stroke="#777" /></g></>;
      break;
    case 'rect':
      body = <><polygon points="28,104 120,104 100,40 48,40" fill={d} /><polygon points="28,104 74,104 60,40 48,40" fill="#222" opacity=".35" /><polygon points="74,104 120,104 100,40 74,44" fill="#c8cacc" opacity=".55" /><ellipse cx="74" cy="40" rx="26" ry="6" fill="#d5d7d9" stroke="#444" /><path d="M28 104 L66 42 M120 104 L84 42 M28 104 L74 44 M120 104 L74 44" stroke="#111" strokeWidth="1.3" fill="none" /></>;
      break;
    case 'eccrect':
      body = <><polygon points="22,104 112,104 120,40 84,40" fill={d} /><polygon points="22,104 66,104 84,40" fill="#222" opacity=".3" /><ellipse cx="102" cy="40" rx="20" ry="6" fill="#d5d7d9" stroke="#444" /><path d="M22 104 L94 42 M112 104 L96 42" stroke="#111" strokeWidth="1.3" fill="none" /></>;
      break;
    case 'shift':
      body = <><polygon points="12,104 100,100 138,52 112,38" fill={d} /><polygon points="12,104 60,102 112,38" fill="#222" opacity=".35" /><ellipse cx="124" cy="42" rx="16" ry="6" fill="#d5d7d9" stroke="#444" /></>;
      break;
    case 'hat':
      body = <><ellipse cx="74" cy="92" rx="56" ry="14" fill="#9fa2a5" /><polygon points="18,92 74,28 130,92 74,106" fill={m} /><polygon points="74,28 74,106 130,92" fill="#e9eaeb" opacity=".8" /></>;
      break;
    case 'cone':
      body = <><ellipse cx="74" cy="100" rx="40" ry="9" fill="#777" /><polygon points="46,40 102,40 114,100 34,100" fill={m} /><ellipse cx="74" cy="40" rx="28" ry="6" fill="#4b4e52" /><ellipse cx="74" cy="40" rx="24" ry="4.5" fill="#25282b" /></>;
      break;
    case 'flange':
      body = <><ellipse cx="74" cy="66" rx="48" ry="52" fill="#9a9da0" transform="rotate(-18 74 66)" /><ellipse cx="74" cy="66" rx="42" ry="46" fill={m} transform="rotate(-18 74 66)" /><ellipse cx="74" cy="66" rx="24" ry="28" fill="#f3f4f6" stroke="#555" transform="rotate(-18 74 66)" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const t = (i / 8) * 2 * Math.PI; return <ellipse key={i} cx={74 + 34 * Math.cos(t)} cy={66 + 38 * Math.sin(t)} rx="3.6" ry="4.2" fill="#3b3e42" />; })}</>;
      break;
    case 'elbow':
      body = <><path d="M30 104 L30 76 Q30 34 72 34 L116 34" fill="none" stroke="#6d7175" strokeWidth="38" /><path d="M30 104 L30 76 Q30 34 72 34 L116 34" fill="none" stroke={m} strokeWidth="30" /><ellipse cx="116" cy="34" rx="7" ry="15" fill="#2e3134" /></>;
      break;
    case 'bif':
      body = <><path d="M74 30 L74 56 L34 104 M74 56 L114 104" fill="none" stroke="#6d7175" strokeWidth="30" strokeLinejoin="round" /><path d="M74 30 L74 56 L34 104 M74 56 L114 104" fill="none" stroke={m} strokeWidth="23" strokeLinejoin="round" /><ellipse cx="74" cy="28" rx="15" ry="6" fill="#2e3134" /></>;
      break;
  }
  return <svg viewBox="0 0 148 120" className="thumb" aria-hidden="true">{defs}{body}</svg>;
}
