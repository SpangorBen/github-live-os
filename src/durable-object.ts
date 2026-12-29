import { DurableObject } from 'cloudflare:workers';
import type { WorkerEnv } from './config';
import type {
  ActionResult,
  EvolutionSnapshot,
  GitHubTelemetry,
  ScreenId,
  SkinId,
  SquadEntry,
  TechLensId,
  VisitorPing,
  WorldSnapshot,
  WorldState,
} from './types';

const SKIN_ORDER: SkinId[] = ['cyberpunk', 'swiss', 'crt', 'chrome'];
const ALLOWED_SCREENS = new Set<ScreenId>(['overview', 'tech', 'radar', 'boss']);
const ALLOWED_LENSES = new Set<TechLensId>(['all', 'frontend', 'java', 'cloud']);

function defaultState(defaultScreen: ScreenId, defaultSkin: SkinId): WorldState {
  return {
    screen: defaultScreen,
    skin: defaultSkin,
    techLens: 'all',
    charge: 80,
    visitorCount: 0,
    bossesSlain: 0,
    bonusBossDamage: 0,
    bonusShield: 0,
    partyBuff: 15,
    lastCombatPopup: 'AUTO-EVOLVED · READY',
    lastCombatColor: '#00F0FF',
    lastFeed: 'Hero evolves from commits/streaks/green CI · Boss evolves from bugs/failed CI/idle days',
    lastActionAt: 0,
  };
}

export class ProfileWorldDO extends DurableObject<WorkerEnv> {
  private lastRefreshClaimAt = 0;

  constructor(ctx: DurableObjectState, env: WorkerEnv) {
    super(ctx, env);
    this.ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS kv_store (
          k TEXT PRIMARY KEY,
          v TEXT NOT NULL
        )
      `);
    });
  }

  private getJson<T>(key: string): T | null {
    const rows = this.ctx.storage.sql
      .exec<{ v: string }>('SELECT v FROM kv_store WHERE k = ?', key)
      .toArray();
    if (rows.length === 0) return null;
    try {
      return JSON.parse(rows[0].v) as T;
    } catch {
      return null;
    }
  }

  private putJson(key: string, val: unknown): void {
    this.ctx.storage.sql.exec(
      'INSERT INTO kv_store (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v',
      key,
      JSON.stringify(val)
    );
  }

  async getSnapshot(defaultScreen: ScreenId, defaultSkin: SkinId): Promise<WorldSnapshot> {
    const state = this.getJson<WorldState>('state') ?? defaultState(defaultScreen, defaultSkin);
    const telemetry = this.getJson<GitHubTelemetry>('telemetry');
    const rawPings = this.getJson<VisitorPing[]>('pings') ?? [];
    const seen = new Set<string>();
    const pings: VisitorPing[] = [];
    for (const p of rawPings) {
      const key = `${p.city.toLowerCase()}|${p.country.toUpperCase()}`;
      if (key === 'des moines|US' || seen.has(key)) continue;
      seen.add(key);
      pings.push(p);
    }
    const squads = this.getJson<SquadEntry[]>('squads') ?? [];
    return { state, telemetry, pings, squads };
  }

  async claimTelemetryRefresh(cooldownMs = 60_000): Promise<boolean> {
    const now = Date.now();
    if (now - this.lastRefreshClaimAt < cooldownMs) return false;
    this.lastRefreshClaimAt = now;
    return true;
  }

  async saveTelemetry(telemetry: GitHubTelemetry): Promise<void> {
    this.putJson('telemetry', telemetry);

    // Sync owner's real GitHub-driven score into the City/Owner Top Slayers board
    const squads = this.getJson<SquadEntry[]>('squads') ?? [];
    const ownerId = `owner:${telemetry.username.toLowerCase()}`;
    const ownerDmg =
      telemetry.commits365 * 20 + telemetry.closedIssues * 180 + telemetry.mergedPRs * 240;
    const idx = squads.findIndex((s) => s.id === ownerId);
    const entry: SquadEntry = {
      id: ownerId,
      label: `@${telemetry.username}`,
      dmg: ownerDmg,
      isOwner: true,
    };
    if (idx >= 0) squads[idx] = entry;
    else squads.push(entry);
    squads.sort((a, b) => b.dmg - a.dmg);
    this.putJson('squads', squads.slice(0, 12));
  }

  async incrementViews(defaultScreen: ScreenId, defaultSkin: SkinId): Promise<void> {
    const state = this.getJson<WorldState>('state') ?? defaultState(defaultScreen, defaultSkin);
    state.visitorCount += 1;
    this.putJson('state', state);
  }

  async recordVisit(ping: VisitorPing, defaultScreen: ScreenId, defaultSkin: SkinId): Promise<void> {
    const state = this.getJson<WorldState>('state') ?? defaultState(defaultScreen, defaultSkin);
    const pingKey = `${ping.city.toLowerCase()}|${ping.country.toUpperCase()}`;
    const existing = this.getJson<VisitorPing[]>('pings') ?? [];
    const sameCityLatest = existing.find(
      (p) => `${p.city.toLowerCase()}|${p.country.toUpperCase()}` === pingKey
    );

    // Dedupe rapid reloads from the same city within 15s to keep visitor count & radar clean
    if (sameCityLatest && ping.ts - sameCityLatest.ts < 15_000) {
      return;
    }

    // Remove legacy GitHub Camo Des Moines entries and any prior row for this city
    const pings = existing.filter((p) => {
      const k = `${p.city.toLowerCase()}|${p.country.toUpperCase()}`;
      return k !== 'des moines|US' && k !== pingKey;
    });

    state.visitorCount += 1;
    pings.unshift(ping);
    this.putJson('state', state);
    this.putJson('pings', pings.slice(0, 10));
  }

  async applyAction(
    cmd: string,
    visitorCity: string,
    visitorCountry: string,
    evo: EvolutionSnapshot,
    defaultScreen: ScreenId,
    defaultSkin: SkinId
  ): Promise<ActionResult> {
    const state = this.getJson<WorldState>('state') ?? defaultState(defaultScreen, defaultSkin);
    const now = Date.now();
    const squadLabel = `${visitorCity.toUpperCase()} · ${visitorCountry.toUpperCase()}`.slice(0, 26);

    if (cmd.startsWith('screen:')) {
      const next = cmd.slice(7) as ScreenId;
      if (!ALLOWED_SCREENS.has(next)) return { ok: false, state, message: 'invalid screen' };
      state.screen = next;
      state.lastFeed = `Switched viewport to ${next.toUpperCase()} from ${squadLabel}`;
      this.putJson('state', state);
      return { ok: true, state, message: 'screen updated' };
    }

    if (cmd.startsWith('lens:')) {
      const next = cmd.slice(5) as TechLensId;
      if (!ALLOWED_LENSES.has(next)) return { ok: false, state, message: 'invalid lens' };
      state.screen = 'tech';
      state.techLens = next;
      state.lastFeed = `Tech Matrix lens set to ${next.toUpperCase()} from ${squadLabel}`;
      this.putJson('state', state);
      return { ok: true, state, message: 'lens updated' };
    }

    if (cmd === 'overclock') {
      state.charge = state.charge >= 150 ? 60 : state.charge + 10;
      state.lastFeed = `Reactor overclocked to ${state.charge}% by ${squadLabel}`;
      this.putJson('state', state);
      return { ok: true, state, message: 'overclocked' };
    }

    if (cmd === 'spectrum') {
      const idx = SKIN_ORDER.indexOf(state.skin);
      state.skin = SKIN_ORDER[(idx + 1) % SKIN_ORDER.length];
      state.lastFeed = `Spectrum shifted to ${state.skin.toUpperCase()} by ${squadLabel}`;
      this.putJson('state', state);
      return { ok: true, state, message: 'spectrum shifted' };
    }

    if (cmd === 'ping') {
      state.screen = 'radar';
      state.lastFeed = `Radar pinged by ${squadLabel}!`;
      this.putJson('state', state);
      return { ok: true, state, message: 'pinged' };
    }

    // Burst rate limit for combat actions (1.5s)
    if (now - state.lastActionAt < 1500) {
      return { ok: false, state, message: 'cooldown' };
    }

    if (cmd === 'assist' || cmd === 'crit') {
      const isCrit = cmd === 'crit';
      const dmg = isCrit
        ? Math.round((1400 + evo.heroLevel * 120) * (1 + state.partyBuff / 100))
        : Math.round((420 + evo.heroLevel * 45) * (evo.streakOverdrive ? 1.25 : 1));

      state.screen = 'boss';
      state.bonusBossDamage += dmg;
      state.lastActionAt = now;
      state.lastCombatPopup = isCrit ? `-${dmg.toLocaleString()} CRIT!` : `-${dmg.toLocaleString()} ASSIST!`;
      state.lastCombatColor = isCrit ? '#F97316' : '#00F0FF';
      state.lastFeed = `${squadLabel} dealt ${dmg.toLocaleString()} DMG (${isCrit ? 'OVERCLOCK CRIT' : 'ASSIST'})`;

      // Handle Boss KO cycle
      if (state.bonusBossDamage >= evo.bossMaxHp) {
        state.bonusBossDamage = state.bonusBossDamage % evo.bossMaxHp;
        state.bossesSlain += 1;
        state.lastCombatPopup = `BOSS KO #${state.bossesSlain}!`;
        state.lastCombatColor = '#A855F7';
        state.lastFeed = `${squadLabel} landed the finishing blow! Bosses slain: ${state.bossesSlain}`;
      }

      // Credit City/Region Squad in Top Slayers
      const squads = this.getJson<SquadEntry[]>('squads') ?? [];
      const squadId = `city:${squadLabel.toLowerCase()}`;
      const existing = squads.find((s) => s.id === squadId);
      if (existing) existing.dmg += dmg;
      else squads.push({ id: squadId, label: squadLabel, dmg });
      squads.sort((a, b) => b.dmg - a.dmg);
      this.putJson('squads', squads.slice(0, 12));
      this.putJson('state', state);
      return { ok: true, state, message: isCrit ? 'crit landed' : 'assist landed' };
    }

    if (cmd === 'shield') {
      state.screen = 'boss';
      state.bonusShield = Math.min(2500, state.bonusShield + 200);
      state.partyBuff = Math.min(100, state.partyBuff + 5);
      state.lastActionAt = now;
      state.lastCombatPopup = '+200 SHD · +5% CRIT';
      state.lastCombatColor = '#22C55E';
      state.lastFeed = `${squadLabel} fortified Hero Shield (+200) & Party Buff (+${state.partyBuff}%)!`;
      this.putJson('state', state);
      return { ok: true, state, message: 'shield fortified' };
    }

    return { ok: false, state, message: 'unknown action' };
  }
}
