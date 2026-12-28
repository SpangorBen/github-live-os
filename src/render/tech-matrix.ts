import type { GitHubTelemetry, TechLensId, ThemePalette } from '../types';
import { escXml } from './shared';

type ZoneId = 'frontend' | 'edge' | 'backend' | 'data';

export interface DynamicTechNode {
  id: string;
  label: string;
  sub: string;
  zone: ZoneId;
  score: number;
  x: number;
  y: number;
  r: number;
  hub: boolean;
  col: string;
  groups: TechLensId[];
}

export interface DynamicTechLink {
  a: string;
  b: string;
  col: string;
  cx: number;
  cy: number;
  groups: TechLensId[];
}

const FRONTEND_SET = new Set([
  'TypeScript', 'JavaScript', 'HTML', 'CSS', 'SCSS', 'Sass', 'Less',
  'Next.js', 'React', 'Angular', 'Vue', 'Svelte', 'Tailwind', 'Vite',
  'Astro', 'Flutter', 'Swift', 'Kotlin', 'Dart', 'MDX',
]);

const EDGE_SET = new Set([
  'CF Workers', 'Vercel', 'API Gateway', 'GraphQL', 'Socket.io',
  'Nginx', 'GH Actions', 'gRPC',
]);

const DATA_SET = new Set([
  'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'SQLite', 'SQL', 'PLpgSQL',
  'Supabase', 'Firebase', 'Prisma', 'Drizzle', 'Docker', 'Dockerfile',
  'Kubernetes', 'Terraform', 'HCL',
]);

function classifyZone(name: string): ZoneId {
  if (FRONTEND_SET.has(name)) return 'frontend';
  if (EDGE_SET.has(name)) return 'edge';
  if (DATA_SET.has(name)) return 'data';
  return 'backend';
}

function zoneGroups(zone: ZoneId): TechLensId[] {
  if (zone === 'frontend') return ['frontend'];
  if (zone === 'edge') return ['frontend', 'cloud'];
  if (zone === 'backend') return ['java'];
  return ['cloud', 'java'];
}

function zoneColor(zone: ZoneId, t: ThemePalette): string {
  if (zone === 'frontend') return t.primary;
  if (zone === 'edge') return t.accent;
  if (zone === 'backend') return t.amber;
  return t.emerald;
}

const ZONE_SLOTS: Record<ZoneId, Array<[number, number]>> = {
  frontend: [
    [131, 152],
    [78, 240],
    [182, 256],
    [102, 336],
    [184, 108],
  ],
  edge: [
    [369, 224],
    [369, 126],
    [369, 326],
    [306, 178],
  ],
  backend: [
    [608, 146],
    [742, 118],
    [782, 184],
    [544, 112],
    [684, 188],
  ],
  data: [
    [640, 312],
    [774, 304],
    [548, 354],
    [712, 362],
    [806, 358],
  ],
};

function shortLabel(name: string): string {
  if (name.length <= 13) return name;
  return name.slice(0, 12) + '…';
}

/**
 * Pure dynamic graph generator: turns ANY user's real GitHub language bytes + detected repo
 * stack signals into a 4-zone animated neural constellation with zero hardcoded stack assumptions.
 */
export function buildDynamicTechGraph(
  telemetry: GitHubTelemetry,
  t: ThemePalette
): { nodes: DynamicTechNode[]; links: DynamicTechLink[] } {
  const bytes = telemetry.languageBytes ?? {};
  const detected = telemetry.detectedTechs ?? {};
  const totalBytes = Math.max(
    1,
    Object.values(bytes).reduce((acc, v) => acc + v, 0)
  );

  // Merge languages & detected techs, deduplicating Dockerfile -> Docker
  const candidates = new Map<string, { label: string; sub: string; score: number; zone: ZoneId }>();

  for (const [rawName, size] of Object.entries(bytes)) {
    if (size <= 0) continue;
    const name = rawName === 'Dockerfile' ? 'Docker' : rawName;
    const pct = Math.max(1, Math.round((size / totalBytes) * 100));
    const score = 100 + (size / totalBytes) * 120;
    const prev = candidates.get(name);
    candidates.set(name, {
      label: name,
      sub: `${pct}% CODE`,
      score: Math.max(prev?.score ?? 0, score),
      zone: classifyZone(name),
    });
  }

  for (const [name, repoCount] of Object.entries(detected)) {
    if (repoCount <= 0) continue;
    const prev = candidates.get(name);
    const boost = 60 + repoCount * 28;
    candidates.set(name, {
      label: name,
      sub: prev ? `${prev.sub} · ${repoCount}R` : `×${repoCount} ${repoCount === 1 ? 'REPO' : 'REPOS'}`,
      score: (prev?.score ?? 0) + boost,
      zone: classifyZone(name),
    });
  }

  // Group and rank top nodes per zone (up to 4-5 real items each)
  const zoneBuckets: Record<ZoneId, Array<{ label: string; sub: string; score: number; zone: ZoneId }>> = {
    frontend: [],
    edge: [],
    backend: [],
    data: [],
  };
  for (const item of candidates.values()) {
    zoneBuckets[item.zone].push(item);
  }
  for (const z of ['frontend', 'edge', 'backend', 'data'] as ZoneId[]) {
    const maxCount = z === 'edge' ? 4 : 5;
    zoneBuckets[z] = zoneBuckets[z].sort((a, b) => b.score - a.score).slice(0, maxCount);
  }

  const nodes: DynamicTechNode[] = [];
  for (const z of ['frontend', 'edge', 'backend', 'data'] as ZoneId[]) {
    const list = zoneBuckets[z];
    const slots = ZONE_SLOTS[z];
    list.forEach((item, idx) => {
      const [x, y] = slots[idx];
      const hub = idx === 0;
      const r = hub ? (z === 'edge' ? 32 : 28) : idx === 1 ? 23 : 20;
      nodes.push({
        id: `${z}-${idx}`,
        label: shortLabel(item.label),
        sub: item.sub.slice(0, 12),
        zone: z,
        score: item.score,
        x,
        y,
        r,
        hub,
        col: zoneColor(z, t),
        groups: zoneGroups(z),
      });
    });
  }

  const links: DynamicTechLink[] = [];
  const byZone = (z: ZoneId) => nodes.filter((n) => n.zone === z);
  const fNodes = byZone('frontend');
  const eNodes = byZone('edge');
  const bNodes = byZone('backend');
  const dNodes = byZone('data');

  const connect = (a: DynamicTechNode, b: DynamicTechNode, col: string, groups: TechLensId[], bend = 18) => {
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 + bend;
    links.push({ a: a.id, b: b.id, col, cx: Math.round(mx), cy: Math.round(my), groups });
  };

  // Intra-zone hub synapses
  for (const [arr, col] of [
    [fNodes, t.primary],
    [eNodes, t.accent],
    [bNodes, t.amber],
    [dNodes, t.emerald],
  ] as Array<[DynamicTechNode[], string]>) {
    for (let i = 1; i < arr.length; i++) {
      connect(arr[0], arr[i], col, arr[0].groups, i % 2 === 0 ? -16 : 16);
    }
  }

  // Cross-zone architecture links: Frontend -> Edge -> Backend -> Data
  if (fNodes[0] && eNodes[0]) connect(fNodes[0], eNodes[0], t.primary, ['frontend', 'cloud'], -24);
  if (fNodes[1] && eNodes[0]) connect(fNodes[1], eNodes[0], t.primary, ['frontend', 'cloud'], 20);
  if (fNodes[2] && eNodes[1]) connect(fNodes[2], eNodes[1], t.accent, ['frontend'], -18);

  if (eNodes[0] && bNodes[0]) connect(eNodes[0], bNodes[0], t.secondary, ['java', 'cloud'], -22);
  if (eNodes[0] && dNodes[0]) connect(eNodes[0], dNodes[0], t.emerald, ['cloud'], 24);
  if (eNodes[1] && bNodes[0]) connect(eNodes[1], bNodes[0], t.accent, ['java'], -14);

  if (bNodes[0] && dNodes[0]) connect(bNodes[0], dNodes[0], t.amber, ['java', 'cloud'], -16);
  if (bNodes[1] && dNodes[1]) connect(bNodes[1], dNodes[1], t.emerald, ['cloud', 'java'], 14);
  if (bNodes[0] && dNodes[1]) connect(bNodes[0], dNodes[1], t.primary, ['java', 'cloud'], 22);

  // Direct Frontend -> Backend bridge if user has no Edge tools yet
  if (eNodes.length === 0 && fNodes[0] && bNodes[0]) {
    connect(fNodes[0], bNodes[0], t.primary, ['frontend', 'java'], -28);
  }
  if (eNodes.length === 0 && fNodes[0] && dNodes[0]) {
    connect(fNodes[0], dNodes[0], t.emerald, ['frontend', 'cloud'], 28);
  }

  return { nodes, links };
}

export function renderTechMatrixContent(
  t: ThemePalette,
  uid: string,
  lens: TechLensId,
  telemetry: GitHubTelemetry
): string {
  const { nodes, links } = buildDynamicTechGraph(telemetry, t);
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));

  const pubNames = telemetry.publicFeaturedRepos.slice(0, 3).map((r) => r.name);
  const pubNote =
    pubNames.length > 0
      ? `PUBLIC: ${pubNames.map(escXml).join(' · ')}`
      : `${telemetry.publicRepoCount} PUBLIC REPOS`;

  const note =
    lens === 'frontend'
      ? `LENS: FRONTEND → EDGE  |  ${pubNote}`
      : lens === 'java'
        ? `LENS: BACKEND & API  |  ${pubNote}`
        : lens === 'cloud'
          ? `LENS: DATA & INFRA  |  ${pubNote}`
          : `${nodes.length} DETECTED TECHS · ${links.length} SYNAPSES  |  ${pubNote}`;

  const edgeHub = nodes.find((n) => n.zone === 'edge' && n.hub);
  const emptyMsg =
    nodes.length === 0
      ? `<text x="440" y="232" text-anchor="middle" font-size="12" fill="${t.muted}">Add GITHUB_TOKEN to scan real repository languages &amp; stack signals</text>`
      : '';

  return `
    <g font-family="ui-monospace, SFMono-Regular, Menlo, monospace">
      <rect x="20" y="60" width="222" height="332" rx="10" fill="${t.primary}" fill-opacity="0.045" stroke="${t.primary}" stroke-opacity="0.28" stroke-dasharray="4 5"/>
      <text x="32" y="78" font-size="8.6" font-weight="700" fill="${t.primary}">ZONE 01 // FRONTEND</text>
      <rect x="260" y="60" width="218" height="332" rx="10" fill="${t.accent}" fill-opacity="0.045" stroke="${t.accent}" stroke-opacity="0.28" stroke-dasharray="4 5"/>
      <text x="272" y="78" font-size="8.6" font-weight="700" fill="${t.accent}">ZONE 02 // EDGE &amp; CI</text>
      <rect x="494" y="60" width="366" height="162" rx="10" fill="${t.amber}" fill-opacity="0.045" stroke="${t.amber}" stroke-opacity="0.32" stroke-dasharray="4 5"/>
      <text x="506" y="78" font-size="8.6" font-weight="700" fill="${t.amber}">ZONE 03 // BACKEND &amp; API</text>
      <rect x="494" y="234" width="366" height="158" rx="10" fill="${t.emerald}" fill-opacity="0.045" stroke="${t.emerald}" stroke-opacity="0.32" stroke-dasharray="4 5"/>
      <text x="506" y="252" font-size="8.6" font-weight="700" fill="${t.emerald}">ZONE 04 // DATA &amp; INFRA</text>

      ${emptyMsg}

      ${links
        .map((l, i) => {
          const A = byId[l.a];
          const B = byId[l.b];
          if (!A || !B) return '';
          const d = `M${A.x},${A.y} Q${l.cx},${l.cy} ${B.x},${B.y}`;
          const active = lens === 'all' || l.groups.includes(lens);
          return `<path d="${d}" fill="none" stroke="${l.col}" stroke-width="${active ? '1.6' : '0.9'}" opacity="${active ? (t.isLight ? '0.78' : '0.68') : '0.11'}" ${active ? `class="dash-march-${uid}"` : ''}/>${active ? `<circle r="${lens === 'all' ? '2.6' : '3.4'}" fill="${l.col}" filter="url(#glow-${uid})"><animateMotion dur="${(1.8 + (i % 5) * 0.35).toFixed(2)}s" begin="${((i % 4) * 0.3).toFixed(1)}s" repeatCount="indefinite" path="${d}"/></circle>` : ''}`;
        })
        .join('')}

      ${
        edgeHub
          ? `<circle cx="${edgeHub.x}" cy="${edgeHub.y}" r="48" fill="none" stroke="${edgeHub.col}" stroke-width="1" stroke-dasharray="6 6" opacity="${lens === 'java' ? '0.18' : '0.55'}"><animateTransform attributeName="transform" type="rotate" from="0 ${edgeHub.x} ${edgeHub.y}" to="360 ${edgeHub.x} ${edgeHub.y}" dur="18s" repeatCount="indefinite"/></circle>`
          : ''
      }

      ${nodes
        .map((n) => {
          const active = lens === 'all' || n.groups.includes(lens);
          return `<g opacity="${active ? '1' : '0.24'}"><circle cx="${n.x}" cy="${n.y}" r="${n.r + 3}" fill="${n.col}" opacity="0.14"/><circle cx="${n.x}" cy="${n.y}" r="${n.r}" fill="${t.isLight ? '#FFFFFF' : '#091124'}" stroke="${n.col}" stroke-width="${n.hub ? '2.4' : '1.6'}"/><text x="${n.x}" y="${n.y - 1}" text-anchor="middle" font-size="${n.hub ? '8.8' : '7.8'}" font-weight="800" fill="${t.text}">${escXml(n.label)}</text><text x="${n.x}" y="${n.y + 10}" text-anchor="middle" font-size="6.0" font-weight="600" fill="${n.col}">${escXml(n.sub)}</text></g>`;
        })
        .join('')}

      <rect x="20" y="398" width="840" height="19" rx="4" fill="${t.panel}" stroke="${t.panelBorder}" stroke-width="0.9"/>
      <text x="32" y="411" font-size="8.0" font-weight="700" fill="${t.text}">${note.slice(0, 96)}</text>
      <g font-size="7.8" font-weight="600">
        <circle cx="598" cy="407.5" r="3" fill="${t.primary}"/><text x="606" y="410.5" fill="${t.muted}">UI</text>
        <circle cx="644" cy="407.5" r="3" fill="${t.accent}"/><text x="652" y="410.5" fill="${t.muted}">EDGE/CI</text>
        <circle cx="716" cy="407.5" r="3" fill="${t.amber}"/><text x="724" y="410.5" fill="${t.muted}">BACKEND</text>
        <circle cx="786" cy="407.5" r="3" fill="${t.emerald}"/><text x="794" y="410.5" fill="${t.muted}">DATA/INFRA</text>
      </g>
    </g>
  `;
}
