import { describe, expect, it } from 'vitest';
import { computeEvolution } from '../src/evolution';
import { sanitizeGraphQLUser, type RawGraphQLUser } from '../src/github';
import { renderBossContent } from '../src/render/boss';
import { buildTerrainMatrix, renderOverviewContent } from '../src/render/overview';
import { escXml, renderDrawerBarSvg } from '../src/render/shared';
import { buildDynamicTechGraph, renderTechMatrixContent } from '../src/render/tech-matrix';
import { resolveTheme } from '../src/render/themes';
import { resolveSlot } from '../src/slots';
import type { GitHubTelemetry, ProfileConfig, WorldState } from '../src/types';

function makeState(overrides: Partial<WorldState> = {}): WorldState {
  return {
    screen: 'overview',
    skin: 'cyberpunk',
    techLens: 'all',
    charge: 80,
    visitorCount: 10,
    bossesSlain: 0,
    bonusBossDamage: 0,
    bonusShield: 0,
    partyBuff: 15,
    lastCombatPopup: 'READY',
    lastCombatColor: '#00F0FF',
    lastFeed: 'test',
    lastActionAt: 0,
    ...overrides,
  };
}

function makeTelemetry(overrides: Partial<GitHubTelemetry> = {}): GitHubTelemetry {
  return {
    username: 'TestUser',
    publicRepoCount: 10,
    commits365: 45,
    totalContributions365: 45,
    restrictedContributions: 0,
    streakDays: 2,
    idleDays: 0,
    greenCI: 3,
    failedCI: 0,
    openBugs: 1,
    closedIssues: 0,
    mergedPRs: 0,
    dailyCommits: [0, 1, 2, 0, 5, 3, 2],
    languageBytes: { TypeScript: 50000, Java: 25000 },
    detectedTechs: { 'Next.js': 2, Docker: 1 },
    publicFeaturedRepos: [{ name: 'open-demo', lang: 'TypeScript', desc: 'Public app', stars: 2 }],
    privateMetricsEnabled: true,
    dataSource: 'graphql',
    fetchedAt: Date.now(),
    ...overrides,
  };
}

describe('evolution engine (Baby -> Adult -> Apex)', () => {
  it('places low activity profiles in Stage 1 (BABY)', () => {
    const evo = computeEvolution(
      makeTelemetry({ commits365: 45, streakDays: 2, greenCI: 3, openBugs: 1, failedCI: 0, idleDays: 0 }),
      makeState({ bossesSlain: 0 })
    );
    expect(evo.heroStage).toBe(1);
    expect(evo.heroMeta.rank).toBe('BABY');
    expect(evo.bossStage).toBe(1);
    expect(evo.bossMeta.rank).toBe('BABY');
  });

  it('evolves active mid-season profiles to Stage 2 (ADULT)', () => {
    const evo = computeEvolution(
      makeTelemetry({ commits365: 420, streakDays: 18, greenCI: 28, closedIssues: 10, openBugs: 4, failedCI: 1, idleDays: 2 }),
      makeState({ bossesSlain: 1 })
    );
    expect(evo.heroStage).toBe(2);
    expect(evo.heroMeta.rank).toBe('ADULT');
    expect(evo.bossStage).toBe(2);
    expect(evo.bossMeta.rank).toBe('ADULT');
    expect(evo.enraged).toBe(true);
    expect(evo.entropyActive).toBe(true);
    expect(evo.heroAegisActive).toBe(false);
  });

  it('evolves high activity profiles to Stage 3 (APEX)', () => {
    const evo = computeEvolution(
      makeTelemetry({ commits365: 1250, streakDays: 65, greenCI: 85, closedIssues: 40, openBugs: 14, failedCI: 8, idleDays: 6 }),
      makeState({ bossesSlain: 4 })
    );
    expect(evo.heroStage).toBe(3);
    expect(evo.heroMeta.rank).toBe('APEX');
    expect(evo.bossStage).toBe(3);
    expect(evo.bossMeta.rank).toBe('APEX');
  });
});

describe('SVG safety & privacy wall', () => {
  it('escapes XML special characters cleanly', () => {
    expect(escXml(`<script>"x"&'y'</script>`)).toBe('&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;');
  });

  it('never leaks private repository names, descriptions, or URLs into telemetry or SVGs', () => {
    const secretName = 'SECRET_PRIVATE_CORP_APP';
    const raw: RawGraphQLUser = {
      login: 'SpangorBen',
      publicRepos: { totalCount: 1 },
      closedIssues: { totalCount: 5 },
      mergedPRs: { totalCount: 3 },
      contributionsCollection: {
        totalCommitContributions: 200,
        restrictedContributionsCount: 150,
        totalPullRequestContributions: 3,
        contributionCalendar: {
          totalContributions: 350,
          weeks: [
            {
              contributionDays: [
                { date: '2026-12-26', contributionCount: 4 },
                { date: '2026-12-27', contributionCount: 6 },
                { date: '2026-12-28', contributionCount: 2 },
              ],
            },
          ],
        },
      },
      repositories: {
        nodes: [
          {
            name: secretName,
            description: 'Super confidential internal payroll backend',
            isPrivate: true,
            primaryLanguage: { name: 'TypeScript' },
            languages: { edges: [{ size: 90000, node: { name: 'TypeScript' } }] },
            rootTree: { entries: [{ name: 'Dockerfile' }, { name: 'next.config.ts' }] },
            openBugIssues: { totalCount: 3 },
            openIssues: { totalCount: 3 },
            pushedAt: new Date().toISOString(),
          },
          {
            name: 'liveCursor',
            description: 'Public realtime cursor app',
            isPrivate: false,
            primaryLanguage: { name: 'JavaScript' },
            languages: { edges: [{ size: 20000, node: { name: 'JavaScript' } }] },
            openBugIssues: { totalCount: 0 },
            openIssues: { totalCount: 0 },
            pushedAt: new Date().toISOString(),
          },
        ],
      },
    };

    const telemetry = sanitizeGraphQLUser(raw, true, { greenCI: 12, failedCI: 0 });
    expect(telemetry.commits365).toBe(350);
    expect(telemetry.openBugs).toBe(3); // private bug count aggregated!
    expect(telemetry.languageBytes.TypeScript).toBe(90000); // private language bytes aggregated!
    expect(telemetry.detectedTechs.Docker).toBe(1); // private manifest signal aggregated!
    expect(telemetry.detectedTechs['Next.js']).toBe(1);
    expect(JSON.stringify(telemetry)).not.toContain(secretName);
    expect(JSON.stringify(telemetry)).not.toContain('confidential');

    const cfg: ProfileConfig = {
      githubUsername: 'SpangorBen',
      displayName: 'Benzzinbi Hamza',
      tagline: 'Systems Architect',
      location: 'Casablanca, MA',
      linkedinUrl: 'https://linkedin.com/in/hamzabenzzinbi',
      defaultScreen: 'overview',
      defaultSkin: 'cyberpunk',
      includePrivateMetrics: true,
    };
    const state = makeState();
    const evo = computeEvolution(telemetry, state);
    const theme = resolveTheme('cyberpunk', 'dark');
    const overviewSvg = renderOverviewContent(theme, 't1', cfg, telemetry, state, evo, []);
    const techSvg = renderTechMatrixContent(theme, 't2', 'all', telemetry);

    expect(overviewSvg).not.toContain(secretName);
    expect(techSvg).not.toContain(secretName);
    expect(techSvg).toContain('liveCursor');
  });

  it('maps real contribution calendar cleanly into an 18x14 isometric heightfield', () => {
    const matrix = buildTerrainMatrix([0, 2, 10, 4, 0, 8, 12], 17, 13);
    expect(matrix.length).toBe(14);
    expect(matrix[0].length).toBe(18);
    expect(matrix.flat().every((v) => Number.isFinite(v) && v >= 4 && v <= 118)).toBe(true);
  });
});

describe('contextual bottom-row slots', () => {
  const cfg: ProfileConfig = {
    githubUsername: 'SpangorBen',
    displayName: 'Benzzinbi Hamza',
    tagline: 'Systems Architect',
    location: 'Casablanca, MA',
    linkedinUrl: 'https://linkedin.com/in/hamzabenzzinbi',
    defaultScreen: 'overview',
    defaultSkin: 'cyberpunk',
    includePrivateMetrics: true,
  };
  const state = makeState();
  const theme = resolveTheme('cyberpunk', 'dark');

  it('shows Boss Raid controls ONLY on the boss screen', () => {
    expect(resolveSlot('boss', 1, state, theme, cfg)?.cmd).toBe('assist');
    expect(resolveSlot('boss', 2, state, theme, cfg)?.cmd).toBe('crit');
    expect(resolveSlot('boss', 3, state, theme, cfg)?.cmd).toBe('shield');
    expect(resolveSlot('boss', 4, state, theme, cfg)).toBeNull();
  });

  it('hides Boss Raid controls on overview and exposes general controls', () => {
    const cmds = ([1, 2, 3, 4] as const).map((n) => resolveSlot('overview', n, state, theme, cfg)?.cmd);
    expect(cmds).toEqual(['overclock', 'spectrum', 'ping', 'linkedin']);
    expect(cmds).not.toContain('assist');
    expect(cmds).not.toContain('crit');
    expect(cmds).not.toContain('shield');
  });

  it('shows Tech Matrix lenses ONLY on the tech screen', () => {
    const cmds = ([1, 2, 3, 4] as const).map((n) => resolveSlot('tech', n, state, theme, cfg)?.cmd);
    expect(cmds).toEqual(['lens:all', 'lens:frontend', 'lens:java', 'lens:cloud']);
  });
});

describe('dynamic repo-driven Tech Matrix', () => {
  it('adapts completely to a Python + Rust + Docker + PostgreSQL profile with zero hardcoded Java/Angular nodes', () => {
    const theme = resolveTheme('cyberpunk', 'dark');
    const pyTelemetry = makeTelemetry({
      languageBytes: { Python: 80000, Rust: 45000 },
      detectedTechs: { Docker: 4, PostgreSQL: 3, FastAPI: 2 },
      publicFeaturedRepos: [{ name: 'rust-api', lang: 'Rust', desc: 'Fast API', stars: 9 }],
    });
    const graph = buildDynamicTechGraph(pyTelemetry, theme);
    const labels = graph.nodes.map((n) => n.label);
    expect(labels).toContain('Python');
    expect(labels).toContain('Rust');
    expect(labels).toContain('Docker');
    expect(labels).toContain('PostgreSQL');
    expect(labels).not.toContain('Angular');
    expect(labels).not.toContain('Spring Boot');
    expect(labels).not.toContain('Kafka');
    expect(graph.links.length).toBeGreaterThan(0);
  });
});

describe('totalRepoCommits, cyber drawer bars, and oscilloscope waves', () => {
  it('aggregates totalRepoCommits from non-fork repos (including private) without leaking names', () => {
    const secretName = 'PRIVATE_COMMIT_REPO';
    const raw: RawGraphQLUser = {
      login: 'SpangorBen',
      publicRepos: { totalCount: 1 },
      contributionsCollection: {
        totalCommitContributions: 5,
        restrictedContributionsCount: 2,
        totalPullRequestContributions: 0,
        contributionCalendar: {
          totalContributions: 7,
          weeks: [{ contributionDays: [{ date: '2026-12-28', contributionCount: 7 }] }],
        },
      },
      repositories: {
        nodes: [
          {
            name: secretName,
            description: 'private',
            isPrivate: true,
            isFork: false,
            defaultBranchRef: { target: { history: { totalCount: 140 } } },
          },
          {
            name: 'public-app',
            description: 'public',
            isPrivate: false,
            isFork: false,
            defaultBranchRef: { target: { history: { totalCount: 60 } } },
          },
          {
            name: 'someone-else-fork',
            description: 'fork',
            isPrivate: false,
            isFork: true,
            defaultBranchRef: { target: { history: { totalCount: 5000 } } },
          },
        ],
      },
    };
    const telemetry = sanitizeGraphQLUser(raw, true, { greenCI: 0, failedCI: 0 });
    expect(telemetry.totalRepoCommits).toBe(200);
    expect(JSON.stringify(telemetry)).not.toContain(secretName);
  });

  it('renders valid cyber drawer bars for tech, radar, and boss with live stats and no private leaks', () => {
    const theme = resolveTheme('cyberpunk', 'dark');
    const telemetry = makeTelemetry({
      detectedTechs: { Docker: 3, 'Next.js': 2, 'CF Workers': 1 },
      publicFeaturedRepos: [{ name: 'open-demo', lang: 'TypeScript', desc: 'Public app', stars: 2 }],
    });
    const state = makeState({ visitorCount: 42 });
    const evo = computeEvolution(telemetry, state);
    const pings = [{ city: 'Casablanca', country: 'MA', latDeg: 33.57, lonDeg: -7.59, ts: Date.now() }];

    const techBar = renderDrawerBarSvg(theme, 't-bar', 'tech', telemetry, state, evo, pings);
    const radarBar = renderDrawerBarSvg(theme, 't-bar', 'radar', telemetry, state, evo, pings);
    const bossBar = renderDrawerBarSvg(theme, 't-bar', 'boss', telemetry, state, evo, pings);

    expect(techBar).toContain('width="880" height="48"');
    expect(techBar).toContain('NEURAL TECH MATRIX');
    expect(techBar).toContain('CLICK TO EXPAND');
    expect(techBar).toContain('Docker');
    expect(radarBar).toContain('GLOBAL VISITOR RADAR');
    expect(radarBar).toContain('42 EDGE HITS');
    expect(radarBar).toContain('CASABLANCA');
    expect(bossBar).toContain('HERO vs BOSS ARENA');
    expect(bossBar).toContain(evo.heroMeta.name);
    expect(bossBar).toContain(evo.bossMeta.name);
  });

  it('renders persistent oscilloscope base traces with pulse-wave overlays in overview', () => {
    const theme = resolveTheme('cyberpunk', 'dark');
    const cfg: ProfileConfig = {
      githubUsername: 'SpangorBen',
      displayName: 'Benzzinbi Hamza',
      tagline: 'Systems Architect',
      location: 'Casablanca, MA',
      linkedinUrl: 'https://linkedin.com/in/hamzabenzzinbi',
      defaultScreen: 'overview',
      defaultSkin: 'cyberpunk',
      includePrivateMetrics: true,
    };
    const telemetry = makeTelemetry({ commits365: 7, totalRepoCommits: 412 });
    const state = makeState();
    const evo = computeEvolution(telemetry, state);
    const svg = renderOverviewContent(theme, 'ov1', cfg, telemetry, state, evo, []);

    expect(svg).toContain('412 COMMITS');
    expect(svg).toContain('opacity="0.34"');
    expect(svg).toContain('pulse-wave-ov1');
    expect(svg).not.toContain('flow-wave-ov1');
  });

  it('renders boss showcase mode with SHD contrast pill and no orphaned ASSIST popup', () => {
    const theme = resolveTheme('cyberpunk', 'dark');
    const telemetry = makeTelemetry({
      commits365: 420,
      streakDays: 18,
      greenCI: 14,
      failedCI: 2,
      openBugs: 0,
    });
    const state = makeState({
      lastCombatPopup: '-1,140 ASSIST!',
      lastCombatColor: '#00F0FF',
    });
    const evo = computeEvolution(telemetry, state);
    const svg = renderBossContent(theme, 'b1', telemetry, state, evo, true);

    expect(svg).toContain('rgba(5,12,24,0.84)');
    expect(svg).toContain(`${evo.heroMeta.rank} vs ${evo.bossMeta.rank}`);
    expect(svg).toContain('CI 14✓/2✗ · BUGS 0');
    expect(svg).not.toContain('ASSIST!');
  });
});
