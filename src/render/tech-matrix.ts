import type { GitHubTelemetry, TechLensId, ThemePalette } from '../types';
import { escXml } from './shared';

interface TechNode {
  id: string;
  label: string;
  sub: string;
  x: number;
  y: number;
  r: number;
  hub?: boolean;
  col: string;
  langKey?: string;
  groups: TechLensId[];
}

export function renderTechMatrixContent(
  t: ThemePalette,
  uid: string,
  lens: TechLensId,
  telemetry: GitHubTelemetry
): string {
  const bytes = telemetry.languageBytes;
  const totalBytes = Math.max(
    1,
    Object.values(bytes).reduce((acc, v) => acc + v, 0)
  );
  const pct = (key: string): string | null => {
    const val = bytes[key] ?? 0;
    if (val <= 0) return null;
    return `${Math.round((val / totalBytes) * 100)}%`;
  };

  const nodes: TechNode[] = [
    { id: 'ts', label: 'TypeScript', sub: pct('TypeScript') ?? 'CORE LANG', x: 118, y: 156, r: 29, hub: true, col: t.primary, langKey: 'TypeScript', groups: ['frontend', 'java'] },
    { id: 'next', label: 'Next.js', sub: 'SSR / APP', x: 76, y: 248, r: 23, col: t.primary, groups: ['frontend'] },
    { id: 'react', label: 'React', sub: 'UI LIB', x: 170, y: 268, r: 21, col: t.primary, groups: ['frontend'] },
    { id: 'ang', label: 'Angular', sub: 'ENTERPRISE', x: 178, y: 114, r: 21, col: t.accent, groups: ['frontend', 'java'] },
    { id: 'tw', label: 'Tailwind', sub: pct('CSS') ?? 'DESIGN SYS', x: 96, y: 344, r: 19, col: t.emerald, groups: ['frontend'] },
    { id: 'cf', label: 'CF Workers', sub: 'EDGE CORE', x: 374, y: 232, r: 35, hub: true, col: t.primary, groups: ['frontend', 'cloud'] },
    { id: 'gw', label: 'API Gateway', sub: 'MESH ROUTE', x: 374, y: 120, r: 24, col: t.secondary, groups: ['java'] },
    { id: 'ws', label: 'Socket.io / WS', sub: 'REALTIME', x: 354, y: 342, r: 23, col: t.accent, groups: ['frontend'] },
    { id: 'java', label: 'Java', sub: pct('Java') ?? 'SYSTEMS', x: 642, y: 98, r: 21, col: t.amber, langKey: 'Java', groups: ['java'] },
    { id: 'spring', label: 'Spring Boot', sub: 'MICROSERV', x: 590, y: 178, r: 28, hub: true, col: t.emerald, groups: ['java'] },
    { id: 'node', label: 'Node.js', sub: pct('JavaScript') ?? 'RUNTIME', x: 554, y: 274, r: 22, col: t.emerald, groups: ['frontend', 'cloud'] },
    { id: 'kafka', label: 'Kafka', sub: 'EVENT BUS', x: 742, y: 162, r: 22, col: t.amber, groups: ['java', 'cloud'] },
    { id: 'kc', label: 'Keycloak / JWT', sub: 'ZERO TRUST', x: 782, y: 98, r: 20, col: t.accent, groups: ['java'] },
    { id: 'pg', label: 'PostgreSQL', sub: 'RELATIONAL', x: 696, y: 278, r: 24, col: t.primary, groups: ['java', 'cloud'] },
    { id: 'mongo', label: 'MongoDB', sub: 'DOCUMENT', x: 526, y: 364, r: 20, col: t.emerald, groups: ['frontend', 'cloud'] },
    { id: 'docker', label: 'Docker', sub: 'CONTAINERS', x: 678, y: 366, r: 23, col: t.primary, groups: ['java', 'cloud'] },
    { id: 'k8s', label: 'Kubernetes', sub: 'ORCHESTRATE', x: 800, y: 334, r: 23, col: t.secondary, groups: ['cloud', 'java'] },
  ];

  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const links: Array<{ a: string; b: string; col: string; c: [number, number]; groups: TechLensId[] }> = [
    { a: 'ts', b: 'next', col: t.primary, c: [84, 198], groups: ['frontend'] },
    { a: 'ts', b: 'react', col: t.primary, c: [158, 210], groups: ['frontend'] },
    { a: 'ts', b: 'ang', col: t.accent, c: [148, 128], groups: ['frontend', 'java'] },
    { a: 'next', b: 'tw', col: t.emerald, c: [64, 298], groups: ['frontend'] },
    { a: 'react', b: 'tw', col: t.emerald, c: [150, 326], groups: ['frontend'] },
    { a: 'next', b: 'cf', col: t.primary, c: [228, 200], groups: ['frontend', 'cloud'] },
    { a: 'react', b: 'ws', col: t.accent, c: [262, 318], groups: ['frontend'] },
    { a: 'ang', b: 'gw', col: t.accent, c: [274, 96], groups: ['java', 'frontend'] },
    { a: 'ts', b: 'node', col: t.primary, c: [320, 212], groups: ['frontend', 'cloud'] },
    { a: 'cf', b: 'node', col: t.primary, c: [464, 240], groups: ['frontend', 'cloud'] },
    { a: 'cf', b: 'gw', col: t.secondary, c: [396, 176], groups: ['cloud', 'java'] },
    { a: 'ws', b: 'node', col: t.accent, c: [452, 320], groups: ['frontend'] },
    { a: 'ws', b: 'mongo', col: t.accent, c: [436, 372], groups: ['frontend', 'cloud'] },
    { a: 'gw', b: 'spring', col: t.secondary, c: [484, 130], groups: ['java'] },
    { a: 'java', b: 'spring', col: t.amber, c: [604, 124], groups: ['java'] },
    { a: 'spring', b: 'kc', col: t.accent, c: [690, 122], groups: ['java'] },
    { a: 'spring', b: 'kafka', col: t.amber, c: [668, 160], groups: ['java', 'cloud'] },
    { a: 'spring', b: 'pg', col: t.emerald, c: [634, 232], groups: ['java', 'cloud'] },
    { a: 'kafka', b: 'pg', col: t.amber, c: [734, 224], groups: ['java', 'cloud'] },
    { a: 'node', b: 'pg', col: t.emerald, c: [626, 286], groups: ['cloud'] },
    { a: 'node', b: 'mongo', col: t.emerald, c: [534, 324], groups: ['frontend', 'cloud'] },
    { a: 'spring', b: 'docker', col: t.primary, c: [626, 290], groups: ['java', 'cloud'] },
    { a: 'node', b: 'docker', col: t.primary, c: [608, 336], groups: ['cloud'] },
    { a: 'docker', b: 'k8s', col: t.secondary, c: [744, 368], groups: ['cloud', 'java'] },
    { a: 'pg', b: 'k8s', col: t.secondary, c: [764, 296], groups: ['cloud'] },
  ];

  // STRICTLY public repos only — sanitized upstream in github.ts
  const pubNames = telemetry.publicFeaturedRepos.slice(0, 3).map((r) => r.name);
  const pubNote =
    pubNames.length > 0
      ? `PUBLIC: ${pubNames.map(escXml).join(' · ')}`
      : `${telemetry.publicRepoCount} PUBLIC REPOS`;

  const note =
    lens === 'frontend'
      ? `LENS: FRONTEND → EDGE  |  ${pubNote}`
      : lens === 'java'
        ? `LENS: JAVA MICROSERVICES  |  ${pubNote}`
        : lens === 'cloud'
          ? `LENS: DATA & CLOUD OPS  |  ${pubNote}`
          : `ALL SYSTEMS · 17 TECHS · 25 SYNAPSES  |  ${pubNote}`;

  return `
    <g font-family="ui-monospace, SFMono-Regular, Menlo, monospace">
      <rect x="20" y="60" width="222" height="332" rx="10" fill="${t.primary}" fill-opacity="0.045" stroke="${t.primary}" stroke-opacity="0.28" stroke-dasharray="4 5"/>
      <text x="32" y="78" font-size="8.6" font-weight="700" fill="${t.primary}">ZONE 01 // FRONTEND CORTEX</text>
      <rect x="260" y="60" width="218" height="332" rx="10" fill="${t.secondary}" fill-opacity="0.045" stroke="${t.secondary}" stroke-opacity="0.28" stroke-dasharray="4 5"/>
      <text x="272" y="78" font-size="8.6" font-weight="700" fill="${t.secondary}">ZONE 02 // EDGE &amp; REALTIME</text>
      <rect x="494" y="60" width="366" height="162" rx="10" fill="${t.amber}" fill-opacity="0.045" stroke="${t.amber}" stroke-opacity="0.32" stroke-dasharray="4 5"/>
      <text x="506" y="78" font-size="8.6" font-weight="700" fill="${t.amber}">ZONE 03 // BACKEND ENGINE</text>
      <rect x="494" y="234" width="366" height="158" rx="10" fill="${t.emerald}" fill-opacity="0.045" stroke="${t.emerald}" stroke-opacity="0.32" stroke-dasharray="4 5"/>
      <text x="506" y="252" font-size="8.6" font-weight="700" fill="${t.emerald}">ZONE 04 // DATA &amp; INFRA VAULT</text>

      ${links
        .map((l, i) => {
          const A = byId[l.a];
          const B = byId[l.b];
          const d = `M${A.x},${A.y} Q${l.c[0]},${l.c[1]} ${B.x},${B.y}`;
          const active = lens === 'all' || l.groups.includes(lens);
          return `<path d="${d}" fill="none" stroke="${l.col}" stroke-width="${active ? '1.6' : '0.9'}" opacity="${active ? (t.isLight ? '0.78' : '0.68') : '0.11'}" ${active ? `class="dash-march-${uid}"` : ''}/>${active ? `<circle r="${lens === 'all' ? '2.6' : '3.4'}" fill="${l.col}" filter="url(#glow-${uid})"><animateMotion dur="${(1.8 + (i % 5) * 0.35).toFixed(2)}s" begin="${((i % 4) * 0.3).toFixed(1)}s" repeatCount="indefinite" path="${d}"/></circle>` : ''}`;
        })
        .join('')}

      <circle cx="374" cy="232" r="52" fill="none" stroke="${t.primary}" stroke-width="1" stroke-dasharray="6 6" opacity="${lens === 'java' ? '0.15' : '0.55'}">
        <animateTransform attributeName="transform" type="rotate" from="0 374 232" to="360 374 232" dur="18s" repeatCount="indefinite"/>
      </circle>

      ${nodes
        .map((n) => {
          const active = lens === 'all' || n.groups.includes(lens);
          return `<g opacity="${active ? '1' : '0.24'}"><circle cx="${n.x}" cy="${n.y}" r="${n.r + 3}" fill="${n.col}" opacity="0.14"/><circle cx="${n.x}" cy="${n.y}" r="${n.r}" fill="${t.isLight ? '#FFFFFF' : '#091124'}" stroke="${n.col}" stroke-width="${n.hub ? '2.4' : '1.6'}"/><text x="${n.x}" y="${n.y - 1}" text-anchor="middle" font-size="${n.hub ? '9.2' : '8.0'}" font-weight="800" fill="${t.text}">${escXml(n.label)}</text><text x="${n.x}" y="${n.y + 10}" text-anchor="middle" font-size="6.4" font-weight="600" fill="${n.col}">${escXml(n.sub)}</text></g>`;
        })
        .join('')}

      <rect x="20" y="398" width="840" height="19" rx="4" fill="${t.panel}" stroke="${t.panelBorder}" stroke-width="0.9"/>
      <text x="32" y="411" font-size="8.0" font-weight="700" fill="${t.text}">${note.slice(0, 92)}</text>
      <g font-size="7.8" font-weight="600">
        <circle cx="598" cy="407.5" r="3" fill="${t.primary}"/><text x="606" y="410.5" fill="${t.muted}">HTTP/EDGE</text>
        <circle cx="670" cy="407.5" r="3" fill="${t.accent}"/><text x="678" y="410.5" fill="${t.muted}">WS</text>
        <circle cx="716" cy="407.5" r="3" fill="${t.amber}"/><text x="724" y="410.5" fill="${t.muted}">KAFKA</text>
        <circle cx="786" cy="407.5" r="3" fill="${t.emerald}"/><text x="794" y="410.5" fill="${t.muted}">DATA/OPS</text>
      </g>
    </g>
  `;
}
