import type {
  EvolutionSnapshot,
  GitHubTelemetry,
  ProfileConfig,
  ScreenId,
  SquadEntry,
  ThemePalette,
  VisitorPing,
  WorldState,
} from '../types';

export function escXml(input: string): string {
  return String(input)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildGlobeMeridianFrames(cx: number, cy: number, r: number, frames: number): string[] {
  return Array.from({ length: 6 }, (_, m) => {
    const baseLon = (m / 6) * Math.PI;
    return Array.from({ length: frames + 1 }, (_, f) => {
      const lon = baseLon + (f / frames) * Math.PI;
      let d = '';
      for (let s = 0; s <= 16; s++) {
        const lat = -Math.PI / 2 + (s / 16) * Math.PI;
        d +=
          (s === 0 ? 'M' : 'L') +
          (cx + r * Math.cos(lat) * Math.sin(lon)).toFixed(1) +
          ',' +
          (cy - r * Math.sin(lat)).toFixed(1);
      }
      return d;
    }).join(';');
  });
}

export function buildCityPinOrbit(
  cx: number,
  cy: number,
  r: number,
  latDeg: number,
  lonDeg: number,
  frames: number
): { cx: string; cy: string; op: string } {
  const lat = (latDeg * Math.PI) / 180;
  const baseLon = (lonDeg * Math.PI) / 180;
  const cxs: string[] = [];
  const cys: string[] = [];
  const ops: string[] = [];
  for (let f = 0; f <= frames; f++) {
    const lon = baseLon + (f / frames) * Math.PI * 2;
    cxs.push((cx + r * Math.cos(lat) * Math.sin(lon)).toFixed(1));
    cys.push((cy - r * Math.sin(lat) * 0.92).toFixed(1));
    ops.push(Math.cos(lat) * Math.cos(lon) > -0.15 ? '1' : '0.16');
  }
  return { cx: cxs.join(';'), cy: cys.join(';'), op: ops.join(';') };
}

export function renderDefs(t: ThemePalette, uid: string, evo: EvolutionSnapshot, charge: number): string {
  const isLight = t.isLight;
  const speed = 1 + (charge - 50) / 140;
  return `
    <defs>
      <linearGradient id="bgGrad-${uid}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${t.bg}"/><stop offset="100%" stop-color="${t.bg2}"/></linearGradient>
      <linearGradient id="bossBg-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${isLight ? '#F8FAFC' : '#070917'}"/>
        <stop offset="50%" stop-color="${isLight ? '#EEF2FF' : '#140C24'}"/>
        <stop offset="100%" stop-color="${isLight ? '#F1F5F9' : '#070E1A'}"/>
      </linearGradient>
      <linearGradient id="hpHero-${uid}" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#0284C7"/><stop offset="100%" stop-color="#00F0FF"/></linearGradient>
      <linearGradient id="hpBoss-${uid}" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#DC2626"/><stop offset="65%" stop-color="#F97316"/><stop offset="100%" stop-color="#FACC15"/></linearGradient>
      <linearGradient id="xpGrad-${uid}" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#10B981"/><stop offset="100%" stop-color="#FACC15"/></linearGradient>
      <radialGradient id="coreGlow-${uid}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${t.primary}" stop-opacity="${isLight ? '0.13' : '0.30'}"/><stop offset="100%" stop-color="${t.bg}" stop-opacity="0"/></radialGradient>
      <radialGradient id="heroAura-${uid}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${evo.heroStage === 3 ? '#FACC15' : '#00F0FF'}" stop-opacity="${isLight ? '0.20' : '0.32'}"/><stop offset="100%" stop-color="${isLight ? '#F8FAFC' : '#070917'}" stop-opacity="0"/></radialGradient>
      <radialGradient id="bossAura-${uid}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${evo.enraged ? '#EF4444' : evo.bossStage === 3 ? '#A855F7' : '#E11D48'}" stop-opacity="${isLight ? '0.18' : evo.enraged ? '0.42' : '0.28'}"/><stop offset="100%" stop-color="${isLight ? '#F8FAFC' : '#070917'}" stop-opacity="0"/></radialGradient>
      <radialGradient id="globeSphere-${uid}" cx="38%" cy="35%" r="65%"><stop offset="0%" stop-color="${t.primary}" stop-opacity="${isLight ? '0.18' : '0.28'}"/><stop offset="100%" stop-color="${t.bg}" stop-opacity="${isLight ? '0.3' : '0.9'}"/></radialGradient>
      <radialGradient id="radarSweep-${uid}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${t.primary}" stop-opacity="${isLight ? '0.28' : '0.5'}"/><stop offset="100%" stop-color="${t.primary}" stop-opacity="0"/></radialGradient>
      <pattern id="gridPat-${uid}" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M 24 0 L 0 0 0 24" fill="none" stroke="${t.grid}" stroke-width="${isLight ? '0.85' : '0.55'}"/></pattern>
      <pattern id="scanlines-${uid}" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1.5" fill="#000000" opacity="${t.scanOpacity}"/></pattern>
      <pattern id="hazard-${uid}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="10" fill="${isLight ? '#DC2626' : '#EF4444'}" opacity="0.88"/></pattern>
      <filter id="glow-${uid}" x="-40%" y="-40%" width="180%" height="180%">${isLight ? `<feOffset dx="0" dy="0"/>` : `<feGaussianBlur stdDeviation="${t.glowStd}" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>`}</filter>
      <clipPath id="vpClip-${uid}"><rect x="0" y="0" width="880" height="460" rx="10"/></clipPath>
      <clipPath id="globeClip-${uid}"><circle cx="652" cy="224" r="76"/></clipPath>
      <clipPath id="tickerClip-${uid}"><rect x="128" y="425" width="730" height="22"/></clipPath>
      <style>
        .flow-wave-${uid} { stroke-dasharray: 240; stroke-dashoffset: 240; animation: waveRun-${uid} ${(3.2 / speed).toFixed(2)}s linear infinite; }
        @keyframes waveRun-${uid} { 0% { stroke-dashoffset: 240; } 100% { stroke-dashoffset: -240; } }
        .pulse-wave-${uid} { stroke-dasharray: 48 220; stroke-dashoffset: 268; animation: pulseRun-${uid} ${(2.6 / speed).toFixed(2)}s linear infinite; }
        @keyframes pulseRun-${uid} { 0% { stroke-dashoffset: 268; } 100% { stroke-dashoffset: 0; } }
        .dash-march-${uid} { stroke-dasharray: 6 6; animation: march-${uid} ${(2.2 / speed).toFixed(2)}s linear infinite; }
        @keyframes march-${uid} { to { stroke-dashoffset: -24; } }
        .ticker-scroll-${uid} { animation: tickerMove-${uid} 28s linear infinite; }
        @keyframes tickerMove-${uid} { 0% { transform: translateX(0px); } 100% { transform: translateX(-1180px); } }
        .fighter-idle-${uid} { animation: floatF-${uid} 3.1s ease-in-out infinite; }
        .fighter-idle-b-${uid} { animation: floatF-${uid} 3.6s ease-in-out infinite reverse; }
        @keyframes floatF-${uid} { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-5px); } }
        .bolt-flicker-${uid} { animation: boltStep-${uid} 1.0s steps(2) infinite; }
        @keyframes boltStep-${uid} { 0%, 35%, 100% { opacity: 0; } 38%, 48% { opacity: 0.95; } 52%, 78% { opacity: 0.12; } 80%, 88% { opacity: 0.9; } }
      </style>
    </defs>
  `;
}

export function renderHudBackdrop(t: ThemePalette, uid: string, screen: ScreenId): string {
  if (screen === 'boss') {
    return `
      <rect width="880" height="460" rx="10" fill="url(#bossBg-${uid})"/>
      <rect width="880" height="460" fill="url(#gridPat-${uid})" opacity="${t.isLight ? '0.68' : '0.26'}"/>
      <ellipse cx="182" cy="264" rx="170" ry="135" fill="url(#heroAura-${uid})"/>
      <ellipse cx="692" cy="260" rx="185" ry="145" fill="url(#bossAura-${uid})"/>
      <g stroke="${t.isLight ? '#64748B' : '#475569'}" stroke-width="0.9" opacity="${t.isLight ? '0.26' : '0.35'}">
        <path d="M14,344 L866,344 M14,364 L866,364 M14,386 L866,386"/>
        <path d="M440,316 L14,394 M440,316 L156,394 M440,316 L298,394 M440,316 L440,394 M440,316 L582,394 M440,316 L724,394 M440,316 L866,394"/>
      </g>
    `;
  }
  return `
    <rect width="880" height="460" rx="10" fill="url(#bgGrad-${uid})"/>
    <rect width="880" height="460" fill="url(#gridPat-${uid})" opacity="${t.isLight ? '0.88' : '0.62'}"/>
    <ellipse cx="440" cy="228" rx="360" ry="200" fill="url(#coreGlow-${uid})"/>
  `;
}

export function renderHudForeground(
  t: ThemePalette,
  uid: string,
  screen: ScreenId,
  config: ProfileConfig,
  telemetry: GitHubTelemetry,
  state: WorldState,
  evo: EvolutionSnapshot,
  pings: VisitorPing[],
  squads: SquadEntry[],
  showcase = false
): string {
  if (screen === 'boss') {
    const top = squads.slice(0, 3);
    const boardText =
      top.length > 0
        ? top.map((s, i) => `${i + 1}. ${escXml(s.label)} (${s.dmg.toLocaleString()})`).join('  ·  ')
        : `1. @${escXml(config.githubUsername)} (awaiting raid)`;
    return `
      <path d="M18,2 L862,2 L878,18 L878,442 L862,458 L18,458 L2,442 L2,18 Z" fill="none" stroke="#334155" stroke-width="2.4"/>
      <path d="M24,6 L856,6 L874,24 L874,436 L856,454 L24,454 L6,436 L6,24 Z" fill="none" stroke="${t.isLight ? '#DC2626' : '#EF4444'}" stroke-width="1" opacity="0.52"/>
      <polygon points="10,22 22,10 108,10 96,22" fill="url(#hazard-${uid})"/>
      <polygon points="772,10 858,10 870,22 784,22" fill="url(#hazard-${uid})"/>
      <polygon points="10,438 96,438 108,450 22,450" fill="url(#hazard-${uid})"/>
      <polygon points="784,438 870,438 858,450 772,450" fill="url(#hazard-${uid})"/>
      <g font-family="ui-monospace, SFMono-Regular, Menlo, monospace">
        <rect x="22" y="388" width="836" height="24" rx="4" fill="${t.isLight ? 'rgba(255,255,255,0.92)' : 'rgba(11,16,32,0.90)'}" stroke="${t.isLight ? '#CBD5E1' : '#334155'}" stroke-width="1"/>
        <text x="440" y="404" text-anchor="middle" font-size="9.5" fill="${t.text}">
          <tspan fill="${t.isLight ? '#B45309' : '#FACC15'}" font-weight="700">TOP SQUADS:</tspan>
          <tspan> ${boardText}  ·  </tspan>
          <tspan fill="${t.primary}" font-weight="700">HITS: ${state.visitorCount.toLocaleString()}</tspan>
        </text>
        <rect x="22" y="418" width="836" height="24" rx="4" fill="${t.isLight ? '#FEF2F2' : 'rgba(24,10,20,0.92)'}" stroke="${t.isLight ? '#FCA5A5' : '#7F1D1D'}" stroke-width="1"/>
        <text x="440" y="434" text-anchor="middle" font-size="9.5" fill="${t.text}">
          <tspan fill="${t.isLight ? '#B91C1C' : '#F87171'}" font-weight="700">AUTO-EVO FEED:</tspan>
          <tspan> ${escXml(showcase || state.lastFeed.includes('click controls below') ? 'Hero grows from commits, streaks & green CI · Boss grows from bugs, failed CI & idle days' : state.lastFeed)}</tspan>
        </text>
      </g>
    `;
  }

  const c = 14;
  const latestCity = pings[0]?.city ? pings[0].city.toUpperCase().slice(0, 12) : 'EDGE';
  const titleLabel = screen === 'tech' ? 'NEURAL TECH MATRIX' : screen === 'radar' ? 'GLOBAL VISITOR RADAR' : 'LIVING COMMAND DECK';
  const tickerText = `● ${escXml(config.displayName.toUpperCase())} (@${escXml(config.githubUsername)})  ·  ${telemetry.publicRepoCount} PUBLIC REPOS  ·  HERO LV.${evo.heroLevel} ${evo.heroMeta.rank}  ·  BOSS LV.${evo.bossLevel} ${evo.bossMeta.rank}  ·  ${telemetry.privateMetricsEnabled ? 'PUBLIC+PRIVATE AGGREGATE SYNC' : 'PUBLIC SYNC'}  ●`;

  return `
    <rect x="0" y="0" width="880" height="48" fill="${t.panel}"/>
    <line x1="0" y1="48" x2="880" y2="48" stroke="${t.panelBorder}" stroke-width="1"/>
    <line x1="0" y1="48" x2="360" y2="48" stroke="${t.primary}" stroke-width="1.8" filter="url(#glow-${uid})"/>
    <g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">
      <rect x="16" y="13" width="22" height="22" rx="4" fill="none" stroke="${t.primary}" stroke-width="1.4"/>
      <polygon points="27,16.5 33,20 33,27 27,30.5 21,27 21,20" fill="none" stroke="${t.secondary}" stroke-width="1.2">
        <animateTransform attributeName="transform" type="rotate" from="0 27 24" to="360 27 24" dur="14s" repeatCount="indefinite"/>
      </polygon>
      <circle cx="27" cy="24" r="2.2" fill="${t.primary}"/>
      <text x="48" y="28" font-size="11.2" font-weight="700" fill="${t.text}">${titleLabel} <tspan fill="${t.muted}">//</tspan> @${escXml(config.githubUsername)} <tspan fill="${t.muted}">//</tspan> <tspan fill="${evo.enraged ? '#EF4444' : t.emerald}">${evo.enraged ? 'CI_ALERT' : 'CI_GREEN'}</tspan></text>
      <rect x="592" y="12" width="136" height="24" rx="12" fill="${t.primary}" fill-opacity="${t.isLight ? '0.12' : '0.16'}" stroke="${t.primary}" stroke-width="1.2"/>
      <text x="660" y="28" text-anchor="middle" font-size="9.0" font-weight="700" fill="${t.primary}">PING: ${escXml(latestCity)}</text>
      <rect x="738" y="12" width="126" height="24" rx="12" fill="${t.secondary}" fill-opacity="${t.isLight ? '0.12' : '0.20'}" stroke="${t.secondary}" stroke-width="1.2"/>
      <text x="801" y="28" text-anchor="middle" font-size="9.0" font-weight="700" fill="${t.isLight ? t.secondary : '#E9D5FF'}">HERO LV.${evo.heroLevel} S${evo.heroStage}</text>
    </g>
    <rect x="0.75" y="0.75" width="878.5" height="458.5" rx="9.5" fill="none" stroke="${t.panelBorder}" stroke-width="1.5"/>
    <g stroke="${t.primary}" stroke-width="2" fill="none">
      <path d="M2,${c} L2,2 L${c},2"/><path d="M${880 - c},2 L878,2 L878,${c}"/>
      <path d="M2,${460 - c} L2,458 L${c},458"/><path d="M${880 - c},458 L878,458 L878,${460 - c}"/>
    </g>
    <rect x="0" y="422" width="880" height="38" fill="${t.panel}"/>
    <line x1="0" y1="422" x2="880" y2="422" stroke="${t.panelBorder}" stroke-width="1"/>
    <rect x="18" y="430" width="98" height="20" rx="3" fill="${t.primary}" opacity="${t.isLight ? '0.14' : '0.18'}" stroke="${t.primary}" stroke-width="0.8"/>
    <text x="67" y="444" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" font-weight="700" fill="${t.primary}">SYS // FEED</text>
    <g clip-path="url(#tickerClip-${uid})" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10.0" fill="${t.muted}">
      <g class="ticker-scroll-${uid}">
        <text x="134" y="444">${tickerText}</text>
        <text x="1314" y="444">${tickerText}</text>
      </g>
    </g>
  `;
}

export function renderButtonSvg(
  label: string,
  active: boolean,
  accentColor: string,
  isLight: boolean,
  sublabel?: string
): string {
  const showDot = active && !sublabel && !isLight;
  const w = Math.max(138, Math.round(label.length * 8.1 + (showDot ? 44 : 32)));
  const h = sublabel ? 42 : 30;
  // Sublabel buttons are the RPG combat controls on 04 HERO vs BOSS — give them a crisp tinted card look
  const isRpg = Boolean(sublabel);
  const bg = isRpg
    ? isLight
      ? accentColor
      : '#0B1222'
    : active
      ? isLight
        ? accentColor
        : '#091326'
      : isLight
        ? '#F1F5F9'
        : '#0B1222';
  const border = isRpg ? accentColor : active ? accentColor : isLight ? '#93C5FD' : '#26354F';
  const fg = isRpg
    ? '#FFFFFF'
    : active
      ? isLight
        ? '#FFFFFF'
        : '#F1F5F9'
      : isLight
        ? '#0F172A'
        : '#CBD5E1';
  const subFg = isRpg ? (isLight ? '#F8FAFC' : accentColor) : active ? (isLight ? '#E0F2FE' : accentColor) : isLight ? '#475569' : '#94A3B8';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escXml(label)}">
  <rect x="0.75" y="0.75" width="${w - 1.5}" height="${h - 1.5}" rx="6" fill="${bg}" stroke="${border}" stroke-width="${isRpg || (active && !isLight) ? '1.5' : '1.2'}"/>
  ${(isRpg || active) && !isLight ? `<rect x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" rx="5" fill="${accentColor}" fill-opacity="${isRpg ? '0.22' : '0.16'}"/>` : ''}
  ${showDot ? `<circle cx="14" cy="15" r="2.6" fill="${accentColor}"/>` : ''}
  <text x="${showDot ? w / 2 + 5 : w / 2}" y="${sublabel ? 18 : 19}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="10.2" font-weight="700" fill="${fg}" letter-spacing="0.4">${escXml(label)}</text>
  ${sublabel ? `<text x="${w / 2}" y="32" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="8.6" font-weight="600" fill="${subFg}">${escXml(sublabel)}</text>` : ''}
</svg>`;
}

export function renderDrawerBarSvg(
  t: ThemePalette,
  uid: string,
  id: 'tech' | 'radar' | 'boss',
  telemetry: GitHubTelemetry,
  state: WorldState,
  evo: EvolutionSnapshot,
  pings: VisitorPing[]
): string {
  const isLight = t.isLight;
  const barAccent = id === 'boss' ? (evo.enraged ? '#EF4444' : '#F97316') : id === 'radar' ? t.secondary : t.primary;
  const badgeNum = id === 'tech' ? '02' : id === 'radar' ? '03' : '04';
  const title = id === 'tech' ? 'NEURAL TECH MATRIX' : id === 'radar' ? 'GLOBAL VISITOR RADAR' : 'HERO vs BOSS ARENA';

  let centerText = '';
  let statusPill: string | null = null;
  if (id === 'tech') {
    const merged = new Set<string>([
      ...Object.keys(telemetry.detectedTechs ?? {}),
      ...Object.keys(telemetry.languageBytes ?? {}),
    ]);
    const topItems = [
      ...Object.entries(telemetry.detectedTechs ?? {}).sort((a, b) => b[1] - a[1]).map(([k]) => k),
      ...Object.entries(telemetry.languageBytes ?? {}).sort((a, b) => b[1] - a[1]).map(([k]) => k),
    ]
      .filter((v, i, arr) => arr.indexOf(v) === i)
      .slice(0, 3);
    centerText = `${merged.size} DETECTED TECHS · ${topItems.length > 0 ? topItems.join(' / ') : 'SCANNING'}`;
  } else if (id === 'radar') {
    const latestCity = pings[0]?.city ? pings[0].city.toUpperCase().slice(0, 14) : 'EDGE';
    centerText = `${state.visitorCount.toLocaleString()} EDGE HITS · LAST PING: ${latestCity}`;
  } else {
    centerText = `LV.${evo.heroLevel} ${evo.heroMeta.name}  VS  LV.${evo.bossLevel} ${evo.bossMeta.name}`;
    statusPill = evo.enraged ? 'ENRAGED' : 'LIVE';
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="880" height="48" viewBox="0 0 880 48" role="img" aria-label="${escXml(title)}">
  <defs>
    <pattern id="barGrid-${uid}-${id}" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="${t.grid}" stroke-width="0.6"/>
    </pattern>
  </defs>
  <rect x="0.75" y="0.75" width="878.5" height="46.5" rx="7" fill="${isLight ? '#FFFFFF' : '#081020'}" stroke="${barAccent}" stroke-opacity="${isLight ? '0.65' : '0.48'}" stroke-width="1.2"/>
  <rect x="1.5" y="1.5" width="877" height="45" rx="6" fill="url(#barGrid-${uid}-${id})" opacity="${isLight ? '0.7' : '0.45'}"/>
  <rect x="1.5" y="8" width="4" height="32" rx="2" fill="${barAccent}"/>
  <g stroke="${barAccent}" stroke-width="1.6" fill="none" opacity="0.85">
    <path d="M870,2 L878,2 L878,10"/>
    <path d="M878,38 L878,46 L870,46"/>
  </g>
  <g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">
    <rect x="16" y="12" width="32" height="24" rx="4" fill="${barAccent}" fill-opacity="${isLight ? '0.14' : '0.18'}" stroke="${barAccent}" stroke-width="1"/>
    <text x="32" y="28" text-anchor="middle" font-size="11" font-weight="800" fill="${barAccent}">${badgeNum}</text>
    <text x="58" y="28" font-size="11.5" font-weight="800" fill="${t.text}" letter-spacing="0.5">${escXml(title)}</text>
    <line x1="252" y1="12" x2="252" y2="36" stroke="${t.panelBorder}" stroke-width="1"/>
    <text x="266" y="28" font-size="9.5" font-weight="700" fill="${t.muted}">${escXml(centerText)}</text>
    ${
      statusPill
        ? `<rect x="646" y="14" width="66" height="20" rx="10" fill="${evo.enraged ? '#EF4444' : t.emerald}" fill-opacity="${isLight ? '0.15' : '0.20'}" stroke="${evo.enraged ? '#EF4444' : t.emerald}" stroke-width="1"/>
           <text x="679" y="27.5" text-anchor="middle" font-size="8.4" font-weight="800" fill="${evo.enraged ? '#EF4444' : t.emerald}">${statusPill}</text>`
        : ''
    }
    <rect x="722" y="11" width="144" height="26" rx="5" fill="${barAccent}" fill-opacity="${isLight ? '0.12' : '0.16'}" stroke="${barAccent}" stroke-width="1"/>
    <circle cx="736" cy="24" r="3" fill="${barAccent}">
      <animate attributeName="opacity" values="1;0.25;1" dur="1.8s" repeatCount="indefinite"/>
    </circle>
    <text x="802" y="27.5" text-anchor="middle" font-size="8.8" font-weight="800" fill="${isLight ? barAccent : '#F1F5F9'}" letter-spacing="0.3">CLICK TO EXPAND &#x25BE;</text>
  </g>
</svg>`;
}
