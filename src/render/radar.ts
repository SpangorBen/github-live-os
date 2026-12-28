import type { ProfileConfig, ThemePalette, VisitorPing, WorldState } from '../types';
import { buildCityPinOrbit, buildGlobeMeridianFrames, escXml } from './shared';

function formatAge(ts: number): string {
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

export function renderRadarContent(
  t: ThemePalette,
  uid: string,
  config: ProfileConfig,
  state: WorldState,
  pings: VisitorPing[]
): string {
  const gcx = 226;
  const gcy = 238;
  const gr = 132;
  const meridians = buildGlobeMeridianFrames(gcx, gcy, gr, 20);
  const displayPings: VisitorPing[] =
    pings.length > 0
      ? pings.slice(0, 5)
      : [{ city: config.location, country: 'EDGE', latDeg: 33.57, lonDeg: -7.59, ts: Date.now() }];

  const pinOrbits = displayPings.map((p, idx) => ({
    idx,
    orbit: buildCityPinOrbit(gcx, gcy, gr, p.latDeg, p.lonDeg, 24),
  }));

  return `
    <g>
      <rect x="20" y="64" width="412" height="340" rx="8" fill="${t.panel}" stroke="${t.panelBorder}" stroke-width="1"/>
      <text x="36" y="86" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="9.5" fill="${t.primary}">// 3D GLOBAL VISITOR RADAR</text>
      <circle cx="${gcx}" cy="${gcy}" r="${gr + 16}" fill="none" stroke="${t.panelBorder}" stroke-width="1" stroke-dasharray="4 6"/>
      <circle cx="${gcx}" cy="${gcy}" r="${gr}" fill="${t.isLight ? '#EFF6FF' : 'rgba(0,0,0,0.32)'}" stroke="${t.primary}" stroke-width="1.5" filter="url(#glow-${uid})"/>
      <ellipse cx="${gcx}" cy="${gcy}" rx="${gr}" ry="42" fill="none" stroke="${t.panelBorder}" stroke-width="0.9"/>
      <ellipse cx="${gcx}" cy="${gcy - 54}" rx="120" ry="24" fill="none" stroke="${t.panelBorder}" stroke-width="0.8"/>
      <ellipse cx="${gcx}" cy="${gcy + 54}" rx="120" ry="24" fill="none" stroke="${t.panelBorder}" stroke-width="0.8"/>
      ${meridians.map((d) => `<path d="${d.split(';')[0]}" fill="none" stroke="${t.secondary}" stroke-width="0.95" opacity="0.52"><animate attributeName="d" values="${d}" dur="18s" repeatCount="indefinite"/></path>`).join('')}
      <g>
        <path d="M${gcx},${gcy} L${gcx},${gcy - gr} A${gr},${gr} 0 0,1 ${gcx + 86},${gcy - 99} Z" fill="url(#radarSweep-${uid})"/>
        <line x1="${gcx}" y1="${gcy}" x2="${gcx}" y2="${gcy - gr}" stroke="${t.primary}" stroke-width="1.8"/>
        <animateTransform attributeName="transform" type="rotate" from="0 ${gcx} ${gcy}" to="360 ${gcx} ${gcy}" dur="6.5s" repeatCount="indefinite"/>
      </g>
      ${pinOrbits.map((p) => `<circle cx="${p.orbit.cx.split(';')[0]}" cy="${p.orbit.cy.split(';')[0]}" opacity="${p.orbit.op.split(';')[0]}" r="4.5" fill="${p.idx === 0 ? t.accent : t.primary}" filter="url(#glow-${uid})"><animate attributeName="cx" values="${p.orbit.cx}" dur="18s" repeatCount="indefinite"/><animate attributeName="cy" values="${p.orbit.cy}" dur="18s" repeatCount="indefinite"/><animate attributeName="opacity" values="${p.orbit.op}" dur="18s" repeatCount="indefinite"/></circle>`).join('')}
    </g>
    <g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">
      <rect x="448" y="64" width="412" height="340" rx="8" fill="${t.panel}" stroke="${t.panelBorder}" stroke-width="1"/>
      <text x="466" y="90" font-size="10" font-weight="700" fill="${t.primary}">// RECENT EDGE PINGS (PRIVACY-SAFE GEO)</text>
      <text x="842" y="90" text-anchor="end" font-size="9.0" fill="${t.muted}">NO IP STORED</text>
      <rect x="466" y="106" width="376" height="24" rx="4" fill="${t.grid}"/>
      <text x="478" y="122" font-size="9.5" font-weight="700" fill="${t.muted}">CITY</text>
      <text x="618" y="122" font-size="9.5" font-weight="700" fill="${t.muted}">REGION</text>
      <text x="692" y="122" font-size="9.5" font-weight="700" fill="${t.muted}">COORDS</text>
      <text x="830" y="122" text-anchor="end" font-size="9.5" font-weight="700" fill="${t.muted}">AGE</text>
      ${displayPings
        .map((c, i) => {
          const y = 152 + i * 39;
          const coords = `${Math.abs(c.latDeg).toFixed(1)}${c.latDeg >= 0 ? 'N' : 'S'}, ${Math.abs(c.lonDeg).toFixed(1)}${c.lonDeg >= 0 ? 'E' : 'W'}`;
          return `<rect x="466" y="${y - 10}" width="376" height="31" rx="4" fill="${i === 0 ? t.primary : 'transparent'}" opacity="${i === 0 ? '0.10' : '0'}"/><circle cx="478" cy="${y + 5}" r="3" fill="${i === 0 ? t.accent : t.primary}"/><text x="488" y="${y + 9}" font-size="10.8" font-weight="600" fill="${t.text}">${escXml(c.city.toUpperCase().slice(0, 14))}</text><text x="618" y="${y + 9}" font-size="10.2" fill="${t.secondary}">${escXml(c.country.slice(0, 4))}</text><text x="692" y="${y + 9}" font-size="9.2" fill="${t.muted}">${coords}</text><text x="830" y="${y + 9}" text-anchor="end" font-size="9.2" fill="${t.muted}">${formatAge(c.ts)}</text>`;
        })
        .join('')}
      <line x1="466" y1="354" x2="842" y2="354" stroke="${t.panelBorder}" stroke-width="1"/>
      <text x="466" y="378" font-size="10" fill="${t.muted}">TOTAL EDGE HITS: <tspan fill="${t.text}" font-weight="700">${state.visitorCount.toLocaleString()}</tspan></text>
      <text x="842" y="378" text-anchor="end" font-size="9.5" fill="${t.primary}">CF-IPCITY</text>
    </g>
  `;
}
