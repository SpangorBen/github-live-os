export type ScreenId = 'overview' | 'tech' | 'radar' | 'boss';
export type SkinId = 'cyberpunk' | 'swiss' | 'crt' | 'chrome';
export type TechLensId = 'all' | 'frontend' | 'java' | 'cloud';

export interface ProfileConfig {
  githubUsername: string;
  displayName: string;
  tagline: string;
  location: string;
  linkedinUrl: string;
  defaultScreen: ScreenId;
  defaultSkin: SkinId;
  includePrivateMetrics: boolean;
}

export interface FeaturedPublicRepo {
  name: string;
  lang: string;
  desc: string;
  stars: number;
}

export interface GitHubTelemetry {
  username: string;
  publicRepoCount: number;
  commits365: number;
  totalRepoCommits?: number;
  totalContributions365: number;
  restrictedContributions: number;
  streakDays: number;
  idleDays: number;
  greenCI: number;
  failedCI: number;
  openBugs: number;
  closedIssues: number;
  mergedPRs: number;
  /** Oldest -> newest daily contribution counts (up to 365 entries). */
  dailyCommits: number[];
  /** Aggregate byte counts across public (+ optionally private) repos — names never leak. */
  languageBytes: Record<string, number>;
  /** Aggregate repo counts per detected framework/tool/infra across public (+ optional private) repos — names never leak. */
  detectedTechs: Record<string, number>;
  /** STRICTLY public repositories only (isPrivate === false). */
  publicFeaturedRepos: FeaturedPublicRepo[];
  privateMetricsEnabled: boolean;
  dataSource: 'graphql' | 'rest-public' | 'fallback';
  fetchedAt: number;
}

export interface VisitorPing {
  city: string;
  country: string;
  latDeg: number;
  lonDeg: number;
  ts: number;
}

export interface SquadEntry {
  id: string;
  label: string;
  dmg: number;
  isOwner?: boolean;
}

export interface WorldState {
  screen: ScreenId;
  skin: SkinId;
  techLens: TechLensId;
  charge: number;
  visitorCount: number;
  bossesSlain: number;
  bonusBossDamage: number;
  bonusShield: number;
  partyBuff: number;
  lastCombatPopup: string;
  lastCombatColor: string;
  lastFeed: string;
  lastActionAt: number;
}

export interface WorldSnapshot {
  state: WorldState;
  telemetry: GitHubTelemetry | null;
  pings: VisitorPing[];
  squads: SquadEntry[];
}

export interface EvolutionStageMeta {
  stage: 1 | 2 | 3;
  name: string;
  rank: 'BABY' | 'ADULT' | 'APEX';
  w: number;
  h: number;
  nextLabel: string;
}

export interface EvolutionSnapshot {
  heroXp: number;
  heroLevel: number;
  heroStage: 1 | 2 | 3;
  heroMeta: EvolutionStageMeta;
  heroHp: number;
  heroMaxHp: number;
  heroAegisActive: boolean;
  heroShield: number;
  streakOverdrive: boolean;
  heroStageProgress: number;
  bossThreat: number;
  bossLevel: number;
  bossStage: 1 | 2 | 3;
  bossMeta: EvolutionStageMeta;
  bossHp: number;
  bossMaxHp: number;
  enraged: boolean;
  entropyActive: boolean;
}

export interface ActionResult {
  ok: boolean;
  state: WorldState;
  message: string;
}

export interface ThemePalette {
  id: string;
  name: string;
  tag: string;
  bg: string;
  bg2: string;
  panel: string;
  panelBorder: string;
  grid: string;
  primary: string;
  secondary: string;
  accent: string;
  emerald: string;
  amber: string;
  text: string;
  muted: string;
  scanOpacity: string;
  glowStd: string;
  isLight: boolean;
}
