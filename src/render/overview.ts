import type {
  EvolutionSnapshot,
  GitHubTelemetry,
  ProfileConfig,
  ThemePalette,
  VisitorPing,
  WorldState,
} from '../types';
import { buildCityPinOrbit, buildGlobeMeridianFrames, escXml } from './shared';
import { mixColor } from './themes';

/**
 * Maps real daily GitHub contribution counts into an 18x14 isometric heightfield.
 * Guarantees a graceful low ridge baseline when a brand-new profile has zero commits.
 */
export function buildTerrainMatrix(dailyCommits: number[], cols = 17, rows = 13): number[][] {
  const grid: number[][] = [];
  const totalCells = (cols + 1) * (rows + 1);
  const src = dailyCommits.length > 0 ? dailyCommits : [0];
  let maxCommit = 1;
  let totalCommitSum = 0;
  for (const c of src) {
    if (c > maxCommit) maxCommit = c;
    totalCommitSum += Math.max(0, c);
  }
  const activityBoost = Math.min(1, 0.55 + Math.log10(totalCommitSum + 10) * 0.22);

  for (let gy = 0; gy <= rows; gy++) {
    const row: number[] = [];
    for (let gx = 0; gx <= cols; gx++) {
      const start = Math.floor(((gy * (cols + 1) + gx) / totalCells) * src.length);
      const end = Math.max(start + 1, Math.floor(((gy * (cols + 1) + gx + 1) / totalCells) * src.length));
      let bucketMax = 0;
      for (let i = start; i < end && i < src.length; i++) {
        if (src[i] > bucketMax) bucketMax = src[i];
      }
      const norm = Math.sqrt(bucketMax / maxCommit);

      // Multi-peak Gaussian topography modulated by real commit spikes so terrain always reads boldly in 3D
      const peakA = Math.exp(-((gx - 8.2) ** 2 / 14 + (gy - 4.0) ** 2 / 8.5)) * 78;
      const peakB = Math.exp(-((gx - 4.2) ** 2 / 9 + (gy - 5.2) ** 2 / 7)) * 42;
      const peakC = Math.exp(-((gx - 12.8) ** 2 / 10 + (gy - 3.6) ** 2 / 6.5)) * 52;
      const wave = (Math.sin(gx * 0.65) * Math.cos(gy * 0.72) + 1) * 5.5;
      const baseTopography = (peakA + peakB + peakC) * activityBoost + wave;
      const dataHeight = norm * 52;
      row.push(Math.max(4, Math.min(118, baseTopography * (0.68 + norm * 0.45) + dataHeight * 0.65)));
    }
    grid.push(row);
  }
  return grid;
}

export function renderOverviewContent(
  t: ThemePalette,
  uid: string,
  config: ProfileConfig,
  telemetry: GitHubTelemetry,
  state: WorldState,
  evo: EvolutionSnapshot,
  pings: VisitorPing[]
): string {
  const COLS = 17;
  const ROWS = 13;
  const originX = 216;
  const originY = 178;
  const sx = 12.4;
  const sy = 6.2;
  const iso = (gx: number, gy: number, h: number): [number, number] => [
    originX + (gx - gy) * sx,
    originY + (gx + gy) * sy - h,
  ];

  const heights = buildTerrainMatrix(telemetry.dailyCommits, COLS, ROWS);
  const faces: string[] = [];
  let maxH = 0;
  let peakGx = 8;
  let peakGy = 4;

  for (let gy = 0; gy < 10; gy++) {
    for (let gx = 0; gx < COLS; gx++) {
      const h00 = heights[gy][gx];
      const h10 = heights[gy][gx + 1];
      const h11 = heights[gy + 1][gx + 1];
      const h01 = heights[gy + 1][gx];
      if (h00 > maxH) {
        maxH = h00;
        peakGx = gx;
        peakGy = gy;
      }
      const p00 = iso(gx, gy, h00);
      const p10 = iso(gx + 1, gy, h10);
      const p11 = iso(gx + 1, gy + 1, h11);
      const p01 = iso(gx, gy + 1, h01);
      const normH = Math.min(1, ((h00 + h10 + h11 + h01) * 0.25) / 108);
      const xb = gx / COLS;
      const wire =
        xb < 0.5
          ? mixColor(t.emerald, t.primary, xb * 2)
          : mixColor(t.primary, t.secondary, (xb - 0.5) * 2);
      const fill = t.isLight
        ? mixColor('#E0F2FE', t.primary, normH * 0.62)
        : mixColor(t.bg2, wire, 0.14 + normH * 0.55);
      faces.push(
        `<polygon points="${p00[0].toFixed(1)},${p00[1].toFixed(1)} ${p10[0].toFixed(1)},${p10[1].toFixed(1)} ${p11[0].toFixed(1)},${p11[1].toFixed(1)} ${p01[0].toFixed(1)},${p01[1].toFixed(1)}" fill="${fill}" fill-opacity="${(t.isLight ? 0.45 + normH * 0.35 : 0.58 + normH * 0.34).toFixed(2)}" stroke="${wire}" stroke-width="0.7" stroke-opacity="${(0.38 + normH * 0.55).toFixed(2)}"/>`
      );
    }
  }

  // Front 3 rows: 3D isometric contribution voxels sampled from the latest 42 days
  const recent = telemetry.dailyCommits.slice(-42);
  let maxRecent = 1;
  for (const c of recent) if (c > maxRecent) maxRecent = c;
  const voxels: string[] = [];
  for (let r = 0; r < 3; r++) {
    for (let gx = 0; gx < 14; gx++) {
      const idx = r * 14 + gx;
      const val = recent[idx] ?? 0;
      const floorH = 6 + Math.round(((Math.sin(gx * 0.72 + r * 1.1) + 1) / 2) * 8);
      const h = Math.min(32, Math.max(floorH, Math.round((val / maxRecent) * 26) + 6));
      const f = gx / 13;
      const gy = 10 + r;
      const topC =
        f < 0.5
          ? mixColor(t.emerald, t.primary, f * 2)
          : mixColor(t.primary, t.secondary, (f - 0.5) * 2);
      const leftC = t.isLight ? mixColor('#BFDBFE', t.primary, 0.4) : mixColor('#091326', topC, 0.42);
      const rightC = t.isLight ? mixColor('#93C5FD', t.primary, 0.55) : mixColor('#050A14', topC, 0.28);
      const t00 = iso(gx + 0.1, gy + 0.1, h);
      const t10 = iso(gx + 0.9, gy + 0.1, h);
      const t11 = iso(gx + 0.9, gy + 0.9, h);
      const t01 = iso(gx + 0.1, gy + 0.9, h);
      const b10 = iso(gx + 0.9, gy + 0.1, 0);
      const b11 = iso(gx + 0.9, gy + 0.9, 0);
      const b01 = iso(gx + 0.1, gy + 0.9, 0);
      voxels.push(
        `<g><polygon points="${t01[0].toFixed(1)},${t01[1].toFixed(1)} ${t11[0].toFixed(1)},${t11[1].toFixed(1)} ${b11[0].toFixed(1)},${b11[1].toFixed(1)} ${b01[0].toFixed(1)},${b01[1].toFixed(1)}" fill="${leftC}" stroke="${topC}" stroke-width="0.45"/><polygon points="${t10[0].toFixed(1)},${t10[1].toFixed(1)} ${t11[0].toFixed(1)},${t11[1].toFixed(1)} ${b11[0].toFixed(1)},${b11[1].toFixed(1)} ${b10[0].toFixed(1)},${b10[1].toFixed(1)}" fill="${rightC}" stroke="${topC}" stroke-width="0.45"/><polygon points="${t00[0].toFixed(1)},${t00[1].toFixed(1)} ${t10[0].toFixed(1)},${t10[1].toFixed(1)} ${t11[0].toFixed(1)},${t11[1].toFixed(1)} ${t01[0].toFixed(1)},${t01[1].toFixed(1)}" fill="${topC}" fill-opacity="0.88" stroke="#FFFFFF" stroke-width="0.35" stroke-opacity="0.5"/></g>`
      );
    }
  }

  const pkMain = iso(peakGx, peakGy, heights[peakGy][peakGx]);
  const pkLeft = iso(4, 5, heights[5][4]);
  const voxAnchor = iso(3.5, 11.8, 16);
  const spikeDefs = [
    { gx: peakGx, gy: peakGy, len: 48, col: t.primary, dur: '2.4s' },
    { gx: Math.min(COLS, peakGx + 3), gy: Math.min(9, peakGy + 1), len: 38, col: t.secondary, dur: '3.1s' },
    { gx: 4, gy: 5, len: 34, col: t.emerald, dur: '2.9s' },
  ];
  const spikes = spikeDefs
    .map((s) => {
      const b = iso(s.gx, s.gy, heights[s.gy][s.gx]);
      return `<g><line x1="${b[0].toFixed(1)}" y1="${b[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${(b[1] - s.len).toFixed(1)}" stroke="${s.col}" stroke-width="1.4" opacity="0.82" filter="url(#glow-${uid})"/><circle cx="${b[0].toFixed(1)}" cy="${b[1].toFixed(1)}" r="2.2" fill="#FFFFFF"><animate attributeName="cy" values="${b[1].toFixed(1)};${(b[1] - s.len).toFixed(1)}" dur="${s.dur}" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0" dur="${s.dur}" repeatCount="indefinite"/></circle></g>`;
    })
    .join('');

  // Right Panel: Holographic Earth Globe with Real Edge Visitor Pings
  const gcx = 652;
  const gcy = 224;
  const gr = 76;
  const meridians = buildGlobeMeridianFrames(gcx, gcy, gr, 18);
  const fallbackPins: VisitorPing[] =
    pings.length > 0
      ? pings.slice(0, 4)
      : [{ city: config.location, country: 'MA', latDeg: 33.57, lonDeg: -7.59, ts: Date.now() }];
  const pinColors = [t.accent, t.primary, t.emerald, t.secondary];
  const pinOrbits = fallbackPins.map((p, i) => ({
    color: pinColors[i % pinColors.length],
    orbit: buildCityPinOrbit(gcx, gcy, gr, p.latDeg, p.lonDeg, 22),
  }));
  const eqBars = [18, 28, 12, 34, 24, 38, 16, 30, 22, 36, 14, 26, 32, 19];

  return `
    <g>
      <rect x="18" y="60" width="420" height="350" rx="8" fill="${t.panel}" stroke="${t.panelBorder}" stroke-width="1.2"/>
      <text x="32" y="80" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.2" font-weight="700" fill="${t.primary}">// 3D REAL CONTRIBUTION TERRAIN</text>
      ${faces.join('')}${voxels.join('')}${spikes}

      <polyline points="118,128 168,128 ${pkLeft[0].toFixed(1)},${pkLeft[1].toFixed(1)}" fill="none" stroke="${t.primary}" stroke-width="1.1"/>
      <rect x="30" y="114" width="118" height="24" rx="4" fill="${t.panel}" stroke="${t.primary}" stroke-width="1.2"/>
      <text x="89" y="130" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.3" font-weight="700" fill="${t.text}">${Math.max(telemetry.commits365, telemetry.totalRepoCommits ?? 0).toLocaleString()} COMMITS</text>

      <polyline points="${pkMain[0].toFixed(1)},${(pkMain[1] - 28).toFixed(1)} 296,96 312,96" fill="none" stroke="${t.secondary}" stroke-width="1.1"/>
      <rect x="312" y="84" width="114" height="24" rx="4" fill="${t.secondary}" fill-opacity="${t.isLight ? '0.12' : '0.26'}" stroke="${t.secondary}" stroke-width="1.2"/>
      <text x="369" y="100" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.3" font-weight="700" fill="${t.isLight ? t.secondary : '#F5F3FF'}">HERO: ${evo.heroMeta.rank}</text>

      <polyline points="104,358 148,358 ${voxAnchor[0].toFixed(1)},${voxAnchor[1].toFixed(1)}" fill="none" stroke="${t.emerald}" stroke-width="1.1"/>
      <rect x="30" y="346" width="128" height="24" rx="4" fill="${t.emerald}" fill-opacity="${t.isLight ? '0.12' : '0.18'}" stroke="${t.emerald}" stroke-width="1.2"/>
      <text x="94" y="362" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.0" font-weight="700" fill="${t.isLight ? t.emerald : '#DCFCE7'}">${telemetry.publicRepoCount} PUBLIC REPOS</text>

      <g font-family="ui-monospace, SFMono-Regular, Menlo, monospace">
        <rect x="274" y="328" width="150" height="66" rx="5" fill="${t.panel}" stroke="${t.panelBorder}" stroke-width="1.1"/>
        <line x1="274" y1="346" x2="424" y2="346" stroke="${t.panelBorder}" stroke-width="0.8"/>
        <text x="284" y="340" font-size="8.4" font-weight="700" fill="${t.primary}">LIVE TELEMETRY</text>
        <text x="284" y="360" font-size="8.2" fill="${t.muted}">HERO LVL: <tspan fill="${t.text}" font-weight="700">LV.${evo.heroLevel} S${evo.heroStage}</tspan></text>
        <text x="284" y="373" font-size="8.2" fill="${t.muted}">STREAK  : <tspan fill="${t.emerald}" font-weight="700">${telemetry.streakDays}d</tspan></text>
        <text x="284" y="386" font-size="8.2" fill="${t.muted}">SOURCE  : <tspan fill="${t.primary}">${escXml(telemetry.privateMetricsEnabled ? 'PUB+PRIV' : 'PUBLIC')}</tspan></text>
      </g>
    </g>

    <g font-family="ui-monospace, SFMono-Regular, Menlo, monospace">
      <rect x="450" y="60" width="412" height="350" rx="8" fill="${t.panel}" stroke="${t.panelBorder}" stroke-width="1.2"/>
      <text x="466" y="80" font-size="9.5" font-weight="700" fill="${t.muted}">LIVE TELEMETRY: <tspan fill="${t.emerald}">ACTIVE</tspan></text>
      <text x="846" y="80" text-anchor="end" font-size="9" fill="${t.muted}">VISITS: ${state.visitorCount.toLocaleString()}</text>
      <circle cx="${gcx}" cy="${gcy}" r="${gr + 8}" fill="none" stroke="${t.primary}" stroke-width="0.8" stroke-dasharray="3 6" opacity="0.55"/>
      <circle cx="${gcx}" cy="${gcy}" r="${gr}" fill="url(#globeSphere-${uid})" stroke="${t.primary}" stroke-width="1.5" filter="url(#glow-${uid})"/>
      <g clip-path="url(#globeClip-${uid})">
        <g fill="${t.isLight ? t.primary : t.emerald}" fill-opacity="0.26" stroke="${t.primary}" stroke-width="0.7" stroke-opacity="0.6">
          <path d="M582,168 C595,164 606,174 612,188 C610,198 602,206 606,216 C614,228 620,248 612,268 C606,274 600,262 598,248 C594,234 584,222 579,206 Z"/>
          <path d="M636,162 C652,158 668,166 672,180 C668,188 658,192 650,190 C660,196 678,208 680,226 C676,246 664,268 654,274 C644,262 640,240 636,222 Z"/>
          <path d="M676,162 C698,158 718,172 722,190 C718,206 704,214 694,206 Z"/>
        </g>
        <ellipse cx="${gcx}" cy="${gcy}" rx="${gr}" ry="24" fill="none" stroke="${t.panelBorder}" stroke-width="0.8"/>
        ${meridians.map((d) => `<path d="${d.split(';')[0]}" fill="none" stroke="${t.primary}" stroke-width="0.75" opacity="0.45"><animate attributeName="d" values="${d}" dur="16s" repeatCount="indefinite"/></path>`).join('')}
      </g>
      <g transform="rotate(-22 ${gcx} ${gcy})"><ellipse cx="${gcx}" cy="${gcy}" rx="108" ry="26" fill="none" stroke="${t.primary}" stroke-width="1.15" opacity="0.72"/><circle r="3.2" fill="${t.primary}" filter="url(#glow-${uid})"><animateMotion dur="5.8s" repeatCount="indefinite" path="M${gcx - 108},${gcy} a108,26 0 1,0 216,0 a108,26 0 1,0 -216,0"/></circle></g>
      <g transform="rotate(24 ${gcx} ${gcy})"><ellipse cx="${gcx}" cy="${gcy}" rx="102" ry="24" fill="none" stroke="${t.secondary}" stroke-width="1.0" opacity="0.62"/><circle r="2.8" fill="${t.accent}" filter="url(#glow-${uid})"><animateMotion dur="7.4s" repeatCount="indefinite" path="M${gcx + 102},${gcy} a102,24 0 1,1 -204,0 a102,24 0 1,1 204,0"/></circle></g>
      ${pinOrbits.map((p) => `<circle cx="${p.orbit.cx.split(';')[0]}" cy="${p.orbit.cy.split(';')[0]}" opacity="${p.orbit.op.split(';')[0]}" r="3.4" fill="${p.color}" filter="url(#glow-${uid})"><animate attributeName="cx" values="${p.orbit.cx}" dur="16s" repeatCount="indefinite"/><animate attributeName="cy" values="${p.orbit.cy}" dur="16s" repeatCount="indefinite"/><animate attributeName="opacity" values="${p.orbit.op}" dur="16s" repeatCount="indefinite"/></circle>`).join('')}
      <rect x="752" y="92" width="96" height="58" rx="4" fill="${t.isLight ? '#EFF6FF' : 'rgba(5,12,26,0.75)'}" stroke="${t.panelBorder}" stroke-width="0.9"/>
      <path d="M754,121 L768,121 L773,108 L778,134 L784,100 L790,140 L796,112 L802,121 L816,121 L822,110 L828,132 L834,104 L840,126 L846,121" fill="none" stroke="${t.primary}" stroke-width="1.3" opacity="0.34"/>
      <path d="M754,121 L768,121 L773,108 L778,134 L784,100 L790,140 L796,112 L802,121 L816,121 L822,110 L828,132 L834,104 L840,126 L846,121" fill="none" stroke="${t.primary}" stroke-width="1.8" filter="url(#glow-${uid})" class="pulse-wave-${uid}"/>
      <rect x="752" y="294" width="96" height="58" rx="4" fill="${t.isLight ? '#EFF6FF' : 'rgba(5,12,26,0.75)'}" stroke="${t.panelBorder}" stroke-width="0.9"/>
      <path d="M754,323 L766,323 L772,306 L778,338 L784,298 L792,344 L798,314 L806,323 L818,323 L824,308 L832,336 L838,316 L846,323" fill="none" stroke="${t.secondary}" stroke-width="1.3" opacity="0.34"/>
      <path d="M754,323 L766,323 L772,306 L778,338 L784,298 L792,344 L798,314 L806,323 L818,323 L824,308 L832,336 L838,316 L846,323" fill="none" stroke="${t.secondary}" stroke-width="1.8" filter="url(#glow-${uid})" class="pulse-wave-${uid}"/>
      ${eqBars.map((h, i) => `<rect x="${470 + i * 7.2}" y="${336 - h}" width="4.4" height="${h}" rx="1" fill="${i % 3 === 0 ? t.emerald : i % 2 === 0 ? t.primary : t.secondary}" opacity="0.88"><animate attributeName="height" values="${Math.max(6, Math.round(h * 0.45))};${h};${Math.max(6, Math.round(h * 0.45))}" dur="${(1.4 + (i % 5) * 0.35).toFixed(2)}s" repeatCount="indefinite"/><animate attributeName="y" values="${336 - Math.max(6, Math.round(h * 0.45))};${336 - h};${336 - Math.max(6, Math.round(h * 0.45))}" dur="${(1.4 + (i % 5) * 0.35).toFixed(2)}s" repeatCount="indefinite"/></rect>`).join('')}
      <text x="470" y="356" font-size="8.6" fill="${t.muted}">CI PASS/FAIL: <tspan fill="${t.text}">${telemetry.greenCI}/${telemetry.failedCI}</tspan></text>
      <text x="470" y="370" font-size="8.6" fill="${t.muted}">OPEN BUGS: <tspan fill="${telemetry.openBugs > 0 ? '#F59E0B' : t.emerald}">${telemetry.openBugs}</tspan></text>
      <text x="470" y="384" font-size="8.6" fill="${t.muted}">IDLE DAYS: <tspan fill="${telemetry.idleDays >= 2 ? '#A855F7' : t.primary}">${telemetry.idleDays}d</tspan></text>
      <rect x="594" y="330" width="144" height="62" rx="4" fill="${t.isLight ? '#EFF6FF' : 'rgba(5,12,26,0.75)'}" stroke="${t.panelBorder}" stroke-width="0.9"/>
      <path d="M598,361 Q616,336 634,361 T670,361 T706,361 T734,361" fill="none" stroke="${t.primary}" stroke-width="1.3" opacity="0.34"/>
      <path d="M598,361 Q616,336 634,361 T670,361 T706,361 T734,361" fill="none" stroke="${t.primary}" stroke-width="1.8" filter="url(#glow-${uid})" class="pulse-wave-${uid}"/>
      <path d="M598,361 Q616,386 634,361 T670,361 T706,361 T734,361" fill="none" stroke="${t.accent}" stroke-width="1.2" opacity="0.34"/>
      <path d="M598,361 Q616,386 634,361 T670,361 T706,361 T734,361" fill="none" stroke="${t.accent}" stroke-width="1.7" filter="url(#glow-${uid})" class="pulse-wave-${uid}"/>
    </g>
  `;
}
