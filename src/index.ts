import { readConfig, type WorkerEnv } from './config';
import { ProfileWorldDO } from './durable-object';
import { computeEvolution } from './evolution';
import { buildFallbackTelemetry, fetchGitHubTelemetry } from './github';
import { renderBossContent } from './render/boss';
import { renderOverviewContent } from './render/overview';
import { renderRadarContent } from './render/radar';
import { renderButtonSvg, renderDefs, renderDrawerBarSvg, renderHudBackdrop, renderHudForeground } from './render/shared';
import { renderTechMatrixContent } from './render/tech-matrix';
import { resolveTheme } from './render/themes';
import { parseSlotNumber, resolveSlot } from './slots';
import type {
  ActionResult,
  EvolutionSnapshot,
  GitHubTelemetry,
  ScreenId,
  SkinId,
  TechLensId,
  VisitorPing,
  WorldSnapshot,
} from './types';

export { ProfileWorldDO };

const TELEMETRY_TTL_MS = 5 * 60 * 1000;
const SVG_HEADERS = {
  'Content-Type': 'image/svg+xml; charset=utf-8',
  'Cache-Control': 'no-cache, no-store, must-revalidate, max-age=0',
  Pragma: 'no-cache',
  Expires: '0',
};

interface ProfileWorldRpcStub {
  getSnapshot(defaultScreen: ScreenId, defaultSkin: SkinId): Promise<WorldSnapshot>;
  saveTelemetry(telemetry: GitHubTelemetry): Promise<void>;
  incrementViews(defaultScreen: ScreenId, defaultSkin: SkinId): Promise<void>;
  recordVisit(ping: VisitorPing, defaultScreen: ScreenId, defaultSkin: SkinId): Promise<void>;
  applyAction(
    cmd: string,
    visitorCity: string,
    visitorCountry: string,
    evo: EvolutionSnapshot,
    defaultScreen: ScreenId,
    defaultSkin: SkinId
  ): Promise<ActionResult>;
}

function getWorldStub(env: WorkerEnv, username: string): ProfileWorldRpcStub {
  const id = env.PROFILE_WORLD.idFromName(`world:${username.toLowerCase()}`);
  return env.PROFILE_WORLD.get(id) as unknown as ProfileWorldRpcStub;
}

function readVisitorPing(request: Request, fallbackLocation: string): VisitorPing {
  const cf = (request as Request & { cf?: { city?: string; country?: string; latitude?: string; longitude?: string } }).cf;
  const city = cf?.city?.trim() || fallbackLocation.split(',')[0]?.trim() || 'Edge';
  const country = cf?.country?.trim() || 'GL';
  const lat = Number.parseFloat(cf?.latitude ?? '');
  const lon = Number.parseFloat(cf?.longitude ?? '');
  return {
    city: city.slice(0, 28),
    country: country.slice(0, 4),
    latDeg: Number.isFinite(lat) ? lat : 33.57,
    lonDeg: Number.isFinite(lon) ? lon : -7.59,
    ts: Date.now(),
  };
}

function isBotOrCamo(ua: string): boolean {
  return /github-camo|bot|crawler|spider|curl|wget|headless/i.test(ua);
}

async function ensureTelemetry(
  stub: ProfileWorldRpcStub,
  existing: GitHubTelemetry | null,
  env: WorkerEnv,
  username: string,
  includePrivate: boolean
): Promise<GitHubTelemetry> {
  if (existing && existing.detectedTechs && existing.totalRepoCommits !== undefined && Date.now() - existing.fetchedAt < TELEMETRY_TTL_MS) {
    return existing;
  }
  try {
    const fresh = await fetchGitHubTelemetry(username, env.GITHUB_TOKEN, includePrivate);
    await stub.saveTelemetry(fresh);
    console.log(
      JSON.stringify({
        event: 'telemetry_refresh',
        source: fresh.dataSource,
        privateMetrics: fresh.privateMetricsEnabled,
        commits365: fresh.commits365,
        publicRepos: fresh.publicRepoCount,
      })
    );
    return fresh;
  } catch (err) {
    console.log(JSON.stringify({ event: 'telemetry_error', message: String(err) }));
    return existing ?? buildFallbackTelemetry(username);
  }
}

function parseScreenOverride(raw: string | null): ScreenId | null {
  if (raw === 'overview' || raw === 'tech' || raw === 'radar' || raw === 'boss') return raw;
  return null;
}

function parseLensOverride(raw: string | null): TechLensId | null {
  if (raw === 'all' || raw === 'frontend' || raw === 'java' || raw === 'cloud') return raw;
  return null;
}

function parseSkinOverride(raw: string | null): SkinId | null {
  if (raw === 'cyberpunk' || raw === 'swiss' || raw === 'crt' || raw === 'chrome') return raw;
  return null;
}

function parseBarId(raw: string | null): 'tech' | 'radar' | 'boss' | null {
  if (raw === 'tech' || raw === 'radar' || raw === 'boss') return raw;
  return null;
}

function escHtml(s: string): string {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildReadmeSnippet(origin: string, username: string, linkedinUrl: string): string {
  const safeOrigin = origin.replace(/\/$/, '');
  return `<div align="center">

<a href="${safeOrigin}/#overview">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/viewport.svg?screen=overview&mode=light" />
    <img src="${safeOrigin}/viewport.svg?screen=overview&mode=dark" width="100%" alt="${username} — GitHub Live OS Overview" />
  </picture>
</a>

<br/>

<a href="${safeOrigin}/#overview"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/btn.svg?id=launch&mode=light" /><img src="${safeOrigin}/btn.svg?id=launch&mode=dark" alt="Launch Zero-Refresh Live OS" /></picture></a>
<a href="${linkedinUrl}"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/btn.svg?id=linkedin&mode=light" /><img src="${safeOrigin}/btn.svg?id=linkedin&mode=dark" alt="Connect" /></picture></a>

</div>

<details>
<summary><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/bar.svg?id=tech&mode=light" /><img src="${safeOrigin}/bar.svg?id=tech&mode=dark" width="100%" alt="02 Neural Tech Matrix" /></picture></summary>
<div align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/viewport.svg?screen=tech&mode=light" />
    <img src="${safeOrigin}/viewport.svg?screen=tech&mode=dark" width="100%" alt="Dynamic Tech Matrix" />
  </picture>
  <br/>
  <a href="${safeOrigin}/?lens=all#tech"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/btn.svg?id=lens:all&mode=light" /><img src="${safeOrigin}/btn.svg?id=lens:all&mode=dark" alt="All Systems" /></picture></a>
  <a href="${safeOrigin}/?lens=frontend#tech"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/btn.svg?id=lens:frontend&mode=light" /><img src="${safeOrigin}/btn.svg?id=lens:frontend&mode=dark" alt="Frontend to Edge" /></picture></a>
  <a href="${safeOrigin}/?lens=java#tech"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/btn.svg?id=lens:java&mode=light" /><img src="${safeOrigin}/btn.svg?id=lens:java&mode=dark" alt="Backend and API" /></picture></a>
  <a href="${safeOrigin}/?lens=cloud#tech"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/btn.svg?id=lens:cloud&mode=light" /><img src="${safeOrigin}/btn.svg?id=lens:cloud&mode=dark" alt="Data and Infra" /></picture></a>
</div>
</details>

<details>
<summary><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/bar.svg?id=radar&mode=light" /><img src="${safeOrigin}/bar.svg?id=radar&mode=dark" width="100%" alt="03 Global Visitor Radar" /></picture></summary>
<div align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/viewport.svg?screen=radar&mode=light" />
    <img src="${safeOrigin}/viewport.svg?screen=radar&mode=dark" width="100%" alt="Global Visitor Radar" />
  </picture>
  <br/>
  <a href="${safeOrigin}/?do=ping#radar"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/btn.svg?id=ping&mode=light" /><img src="${safeOrigin}/btn.svg?id=ping&mode=dark" alt="Ping My City" /></picture></a>
  <a href="${safeOrigin}/#radar"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/btn.svg?id=launch&mode=light" /><img src="${safeOrigin}/btn.svg?id=launch&mode=dark" alt="Open Live Radar" /></picture></a>
</div>
</details>

<details>
<summary><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/bar.svg?id=boss&mode=light" /><img src="${safeOrigin}/bar.svg?id=boss&mode=dark" width="100%" alt="04 Hero vs Boss Arena" /></picture></summary>
<div align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/viewport.svg?screen=boss&mode=light" />
    <img src="${safeOrigin}/viewport.svg?screen=boss&mode=dark" width="100%" alt="Hero vs Boss Arena" />
  </picture>
  <br/>
  <a href="${safeOrigin}/?do=assist#boss"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/btn.svg?id=assist&mode=light" /><img src="${safeOrigin}/btn.svg?id=assist&mode=dark" alt="Assist Hero" /></picture></a>
  <a href="${safeOrigin}/?do=crit#boss"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/btn.svg?id=crit&mode=light" /><img src="${safeOrigin}/btn.svg?id=crit&mode=dark" alt="Overclock Crit" /></picture></a>
  <a href="${safeOrigin}/?do=shield#boss"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/btn.svg?id=shield&mode=light" /><img src="${safeOrigin}/btn.svg?id=shield&mode=dark" alt="Fortify Shield" /></picture></a>
</div>
</details>

<div align="center">
<br/>
<sub>Powered by <a href="https://github.com/SpangorBen/github-live-os"><strong>GitHub Live OS</strong></a> — Fork &amp; deploy your own on Cloudflare Workers in 2 minutes.</sub>
</div>`;
}

function renderLandingHtml(origin: string, username: string, linkedinUrl: string): string {
  const safeUser = escHtml(username);
  const safeLinkedin = escHtml(linkedinUrl);
  const snippet = escHtml(buildReadmeSnippet(origin, username, linkedinUrl));
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${safeUser} // GitHub Live OS</title>
  <style>
    :root { --bg: #0b0f19; --card: #121826; --border: #263248; --fg: #e6edf3; --muted: #8b9bb4; --accent: #00f0ff; --ok: #4ade80; }
    body.light { --bg: #f8fafc; --card: #ffffff; --border: #cbd5e1; --fg: #0f172a; --muted: #475569; --accent: #1d4ed8; --ok: #16a34a; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: var(--bg); color: var(--fg); padding: 20px 16px 40px; transition: background 180ms, color 180ms; }
    .wrap { max-width: 920px; margin: 0 auto; }
    .top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 14px; }
    .brand { display: flex; align-items: center; gap: 10px; }
    h1 { font-size: 16px; margin: 0; letter-spacing: 0.6px; }
    .pill { font-size: 11px; padding: 3px 9px; border-radius: 999px; border: 1px solid var(--border); background: var(--card); color: var(--muted); }
    .pill.live { color: var(--ok); }
    .top-actions { display: flex; align-items: center; gap: 8px; }
    .btn { font-family: inherit; font-size: 11.5px; font-weight: 700; padding: 8px 13px; border-radius: 7px; border: 1px solid var(--border); background: var(--card); color: var(--fg); cursor: pointer; transition: transform 100ms, border-color 140ms, background 140ms; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; }
    .btn:hover { transform: translateY(-1px); border-color: var(--accent); }
    .btn.active { background: var(--accent); color: #041018; border-color: var(--accent); }
    body.light .btn.active { color: #ffffff; }
    .btn.rpg-blue { border-color: #0ea5e9; background: rgba(14,165,233,0.18); color: var(--fg); }
    .btn.rpg-amber { border-color: #f97316; background: rgba(249,115,22,0.18); color: var(--fg); }
    .btn.rpg-green { border-color: #22c55e; background: rgba(34,197,94,0.18); color: var(--fg); }
    #viewport { width: 100%; border-radius: 10px; overflow: hidden; border: 1px solid var(--border); background: var(--card); min-height: 220px; display: flex; align-items: center; justify-content: center; transition: opacity 120ms; }
    #viewport svg { width: 100%; height: auto; display: block; }
    #viewport.busy { opacity: 0.65; }
    .dock { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 12px; }
    details { margin-top: 22px; background: var(--card); border: 1px solid var(--border); border-radius: 9px; padding: 12px 14px; }
    summary { cursor: pointer; font-size: 12px; font-weight: 700; color: var(--fg); }
    pre { margin: 12px 0 0; background: var(--bg); border: 1px solid var(--border); border-radius: 7px; padding: 12px; overflow-x: auto; font-size: 11.5px; color: var(--muted); }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="top">
      <div class="brand">
        <h1>${safeUser.toUpperCase()} // LIVE OS</h1>
        <span id="statusPill" class="pill live">ZERO-REFRESH SPA</span>
      </div>
      <div class="top-actions">
        <button id="skinBtn" type="button" class="btn">Skin: Cyberpunk</button>
        <button id="themeBtn" type="button" class="btn">Light Mode</button>
        <a class="btn" href="https://github.com/${encodeURIComponent(username)}" target="_blank" rel="noopener">GitHub Profile &rarr;</a>
      </div>
    </div>

    <div id="viewport"><span class="pill">Booting live edge viewport...</span></div>

    <div id="tabs" class="dock"></div>
    <div id="actions" class="dock"></div>

    <details>
      <summary>Self-Host README.md Snippet (Option 2 Zero-Refresh Drawers)</summary>
      <pre>${snippet}</pre>
    </details>
  </div>

  <script>
    (function () {
      const SCREENS = [
        { id: 'overview', label: '01 OVERVIEW' },
        { id: 'tech', label: '02 TECH MATRIX' },
        { id: 'radar', label: '03 RADAR' },
        { id: 'boss', label: '04 HERO vs BOSS' }
      ];
      const LINKEDIN_URL = ${JSON.stringify(safeLinkedin)};
      const VALID = new Set(['overview', 'tech', 'radar', 'boss']);
      const VALID_LENSES = new Set(['all', 'frontend', 'java', 'cloud']);
      const SKINS = ['cyberpunk', 'swiss', 'crt', 'chrome'];
      const SKIN_LABELS = { cyberpunk: 'Cyberpunk', swiss: 'Swiss', crt: 'CRT', chrome: 'Chrome' };
      const VALID_ACTIONS = new Set(['overclock', 'ping', 'assist', 'crit', 'shield']);
      const q = new URLSearchParams(location.search);
      const initialLens = q.get('lens');
      const initialSkin = q.get('skin');
      const initialDo = q.get('do');
      const state = {
        screen: VALID.has(location.hash.slice(1)) ? location.hash.slice(1) : 'overview',
        lens: initialLens && VALID_LENSES.has(initialLens) ? initialLens : 'all',
        skin: initialSkin && SKINS.includes(initialSkin) ? initialSkin : 'cyberpunk',
        mode: window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
      };

      const vp = document.getElementById('viewport');
      const pill = document.getElementById('statusPill');
      const themeBtn = document.getElementById('themeBtn');
      const skinBtn = document.getElementById('skinBtn');

      function applyBodyTheme() {
        document.body.classList.toggle('light', state.mode === 'light');
        themeBtn.textContent = state.mode === 'light' ? 'Dark Mode' : 'Light Mode';
        skinBtn.textContent = 'Skin: ' + (SKIN_LABELS[state.skin] || 'Cyberpunk');
      }

      async function loadSvg() {
        const t0 = performance.now();
        vp.classList.add('busy');
        try {
          const qs = new URLSearchParams({ mode: state.mode, screen: state.screen, lens: state.lens, skin: state.skin, t: String(Date.now()) });
          const res = await fetch('/viewport.svg?' + qs.toString(), { cache: 'no-store' });
          const svg = await res.text();
          vp.innerHTML = svg;
          const ms = Math.round(performance.now() - t0);
          pill.textContent = 'LIVE · ' + ms + 'ms';
        } catch (err) {
          pill.textContent = 'RETRYING...';
        } finally {
          vp.classList.remove('busy');
        }
      }

      async function sendAction(cmd) {
        const t0 = performance.now();
        vp.classList.add('busy');
        try {
          const res = await fetch('/api/act?cmd=' + encodeURIComponent(cmd), { method: 'POST' });
          const data = await res.json();
          pill.textContent = (data.message || 'updated') + ' · ' + Math.round(performance.now() - t0) + 'ms';
          await loadSvg();
        } catch (err) {
          pill.textContent = 'ACTION FAILED';
          vp.classList.remove('busy');
        }
      }

      function renderControls() {
        const tabs = document.getElementById('tabs');
        tabs.innerHTML = SCREENS.map(s =>
          '<button type="button" class="btn' + (state.screen === s.id ? ' active' : '') + '" data-screen="' + s.id + '">' + s.label + '</button>'
        ).join('');
        tabs.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
          state.screen = b.dataset.screen;
          history.replaceState(null, '', '#' + state.screen);
          renderControls();
          loadSvg();
        }));

        const actions = document.getElementById('actions');
        if (state.screen === 'overview') {
          actions.innerHTML =
            '<button type="button" class="btn" data-cmd="overclock">OVERCLOCK +10%</button>' +
            '<button type="button" class="btn" data-skin-cycle="1">CYCLE SKIN</button>' +
            '<button type="button" class="btn" data-cmd="ping">PING RADAR</button>' +
            '<a class="btn" href="' + LINKEDIN_URL + '" target="_blank" rel="noopener">CONNECT &rarr;</a>';
        } else if (state.screen === 'tech') {
          const lenses = [
            { id: 'all', label: 'ALL SYSTEMS' },
            { id: 'frontend', label: 'FRONTEND -> EDGE' },
            { id: 'java', label: 'BACKEND & API' },
            { id: 'cloud', label: 'DATA & INFRA' }
          ];
          actions.innerHTML = lenses.map(l =>
            '<button type="button" class="btn' + (state.lens === l.id ? ' active' : '') + '" data-lens="' + l.id + '">' + l.label + '</button>'
          ).join('');
        } else if (state.screen === 'radar') {
          actions.innerHTML =
            '<button type="button" class="btn" data-cmd="ping">PING MY CITY</button>' +
            '<button type="button" class="btn" data-skin-cycle="1">CYCLE SKIN</button>' +
            '<a class="btn" href="' + LINKEDIN_URL + '" target="_blank" rel="noopener">CONNECT &rarr;</a>';
        } else {
          actions.innerHTML =
            '<button type="button" class="btn rpg-blue" data-cmd="assist">ASSIST HERO</button>' +
            '<button type="button" class="btn rpg-amber" data-cmd="crit">OVERCLOCK CRIT</button>' +
            '<button type="button" class="btn rpg-green" data-cmd="shield">FORTIFY SHIELD (+200)</button>';
        }

        actions.querySelectorAll('[data-cmd]').forEach(b => b.addEventListener('click', () => sendAction(b.dataset.cmd)));
        actions.querySelectorAll('[data-skin-cycle]').forEach(b => b.addEventListener('click', () => {
          state.skin = SKINS[(SKINS.indexOf(state.skin) + 1) % SKINS.length];
          applyBodyTheme();
          loadSvg();
        }));
        actions.querySelectorAll('[data-lens]').forEach(b => b.addEventListener('click', () => {
          state.lens = b.dataset.lens;
          renderControls();
          loadSvg();
        }));
      }

      skinBtn.addEventListener('click', () => {
        state.skin = SKINS[(SKINS.indexOf(state.skin) + 1) % SKINS.length];
        applyBodyTheme();
        loadSvg();
      });

      themeBtn.addEventListener('click', () => {
        state.mode = state.mode === 'light' ? 'dark' : 'light';
        applyBodyTheme();
        loadSvg();
      });

      window.addEventListener('hashchange', () => {
        const h = location.hash.slice(1);
        if (VALID.has(h) && h !== state.screen) {
          state.screen = h;
          renderControls();
          loadSvg();
        }
      });

      applyBodyTheme();
      renderControls();
      if (initialDo && VALID_ACTIONS.has(initialDo)) {
        history.replaceState(null, '', '#' + state.screen);
        sendAction(initialDo);
      } else {
        loadSvg();
      }
    })();
  </script>
</body>
</html>`;
}

export default {
  async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const config = readConfig(env);
    const stub = getWorldStub(env, config.githubUsername);

    try {
      if (url.pathname === '/health') {
        const snap = await stub.getSnapshot(config.defaultScreen, config.defaultSkin);
        const telemetry = await ensureTelemetry(stub, snap.telemetry, env, config.githubUsername, config.includePrivateMetrics);
        const evo = computeEvolution(telemetry, snap.state);
        return Response.json({
          ok: true,
          username: config.githubUsername,
          dataSource: telemetry.dataSource,
          privateMetricsEnabled: telemetry.privateMetricsEnabled,
          publicRepoCount: telemetry.publicRepoCount,
          commits365: telemetry.commits365,
          totalRepoCommits: telemetry.totalRepoCommits ?? 0,
          streakDays: telemetry.streakDays,
          idleDays: telemetry.idleDays,
          greenCI: telemetry.greenCI,
          failedCI: telemetry.failedCI,
          openBugs: telemetry.openBugs,
          hero: { level: evo.heroLevel, stage: evo.heroStage, name: evo.heroMeta.name, rank: evo.heroMeta.rank },
          boss: { level: evo.bossLevel, stage: evo.bossStage, name: evo.bossMeta.name, rank: evo.bossMeta.rank },
          topTechs: Object.entries(telemetry.detectedTechs ?? {})
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(([name]) => name),
          topLanguages: Object.entries(telemetry.languageBytes ?? {})
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([name]) => name),
          screen: snap.state.screen,
          skin: snap.state.skin,
          visitorCount: snap.state.visitorCount,
          fetchedAt: new Date(telemetry.fetchedAt).toISOString(),
        });
      }

      if (url.pathname === '/viewport.svg') {
        const mode = url.searchParams.get('mode') === 'light' ? 'light' : 'dark';
        const overrideScreen = parseScreenOverride(url.searchParams.get('screen'));
        const overrideLens = parseLensOverride(url.searchParams.get('lens'));
        const snap = await stub.getSnapshot(config.defaultScreen, config.defaultSkin);
        const telemetry = await ensureTelemetry(stub, snap.telemetry, env, config.githubUsername, config.includePrivateMetrics);
        const activeScreen = overrideScreen ?? snap.state.screen;
        const activeLens = overrideLens ?? snap.state.techLens;
        const evo = computeEvolution(telemetry, snap.state);
        const activeSkin = parseSkinOverride(url.searchParams.get('skin')) ?? config.defaultSkin;
        const t = resolveTheme(activeSkin, mode);
        const uid = `${t.id}-${activeScreen}`;

        const ua = request.headers.get('user-agent') ?? '';
        if (ua.toLowerCase().includes('github-camo')) {
          ctx.waitUntil(stub.incrementViews(config.defaultScreen, config.defaultSkin));
        } else if (!isBotOrCamo(ua)) {
          const ping = readVisitorPing(request, config.location);
          ctx.waitUntil(stub.recordVisit(ping, config.defaultScreen, config.defaultSkin));
        }

        const content =
          activeScreen === 'tech'
            ? renderTechMatrixContent(t, uid, activeLens, telemetry)
            : activeScreen === 'radar'
              ? renderRadarContent(t, uid, config, snap.state, snap.pings)
              : activeScreen === 'boss'
                ? renderBossContent(t, uid, telemetry, snap.state, evo)
                : renderOverviewContent(t, uid, config, telemetry, snap.state, evo, snap.pings);

        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 460" width="100%" role="img" aria-label="${escHtml(config.displayName)} GitHub Live OS">
${renderDefs(t, uid, evo, snap.state.charge)}
<g clip-path="url(#vpClip-${uid})">
${renderHudBackdrop(t, uid, activeScreen)}
${content}
${renderHudForeground(t, uid, activeScreen, config, telemetry, snap.state, evo, snap.pings, snap.squads)}
${!t.isLight ? `<rect width="880" height="460" fill="url(#scanlines-${uid})" pointer-events="none"/>` : ''}
</g>
</svg>`;
        return new Response(svg, { headers: SVG_HEADERS });
      }

      if (url.pathname === '/bar.svg') {
        const barId = parseBarId(url.searchParams.get('id')) ?? 'tech';
        const mode = url.searchParams.get('mode') === 'light' ? 'light' : 'dark';
        const snap = await stub.getSnapshot(config.defaultScreen, config.defaultSkin);
        const telemetry = await ensureTelemetry(stub, snap.telemetry, env, config.githubUsername, config.includePrivateMetrics);
        const evo = computeEvolution(telemetry, snap.state);
        const activeSkin = parseSkinOverride(url.searchParams.get('skin')) ?? config.defaultSkin;
        const t = resolveTheme(activeSkin, mode);
        const svg = renderDrawerBarSvg(t, `${t.id}-bar`, barId, telemetry, snap.state, evo, snap.pings);
        return new Response(svg, { headers: SVG_HEADERS });
      }

      if (url.pathname === '/btn.svg') {
        const id = url.searchParams.get('id') ?? 'screen:overview';
        const mode = url.searchParams.get('mode') === 'light' ? 'light' : 'dark';
        const snap = await stub.getSnapshot(config.defaultScreen, config.defaultSkin);
        const activeSkin = parseSkinOverride(url.searchParams.get('skin')) ?? config.defaultSkin;
        const t = resolveTheme(activeSkin, mode);

        const map: Record<string, { label: string; active: boolean; color: string; sub?: string }> = {
          'screen:overview': { label: '01 OVERVIEW', active: snap.state.screen === 'overview', color: t.primary },
          'screen:tech': { label: '02 TECH MATRIX', active: snap.state.screen === 'tech', color: t.primary },
          'screen:radar': { label: '03 RADAR', active: snap.state.screen === 'radar', color: t.primary },
          'screen:boss': { label: '04 HERO vs BOSS', active: snap.state.screen === 'boss', color: '#EF4444' },
          'lens:all': { label: 'ALL SYSTEMS', active: snap.state.techLens === 'all', color: t.primary },
          'lens:frontend': { label: 'FRONTEND -> EDGE', active: snap.state.techLens === 'frontend', color: t.primary },
          'lens:java': { label: 'BACKEND & API', active: snap.state.techLens === 'java', color: t.amber },
          'lens:cloud': { label: 'DATA & INFRA', active: snap.state.techLens === 'cloud', color: t.emerald },
          assist: { label: 'ASSIST HERO', active: true, color: '#0EA5E9', sub: 'Co-op Strike' },
          crit: { label: 'OVERCLOCK CRIT', active: true, color: '#F97316', sub: `+${snap.state.partyBuff}% Buff` },
          shield: { label: 'FORTIFY SHIELD', active: true, color: '#22C55E', sub: '+200 SHD' },
          overclock: { label: 'OVERCLOCK +10%', active: false, color: t.secondary },
          spectrum: { label: 'SHIFT SPECTRUM', active: false, color: t.primary },
          ping: { label: 'PING RADAR', active: false, color: t.accent },
          linkedin: { label: 'CONNECT ->', active: false, color: t.secondary },
          launch: { label: 'LAUNCH ZERO-REFRESH LIVE OS ->', active: true, color: t.primary },
          'play-spa': { label: 'ZERO-REFRESH ARENA ->', active: true, color: '#A855F7', sub: 'Instant App' },
        };

        const btn = map[id] ?? { label: 'LIVE OS', active: false, color: t.primary };
        const svg = renderButtonSvg(btn.label, btn.active, btn.color, t.isLight, btn.sub);
        return new Response(svg, { headers: SVG_HEADERS });
      }

      if (url.pathname === '/slot.svg') {
        const slotNum = parseSlotNumber(url.searchParams.get('n'));
        if (!slotNum) {
          return new Response('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>', { headers: SVG_HEADERS });
        }
        const mode = url.searchParams.get('mode') === 'light' ? 'light' : 'dark';
        const snap = await stub.getSnapshot(config.defaultScreen, config.defaultSkin);
        const t = resolveTheme(snap.state.skin, mode);
        const spec = resolveSlot(snap.state.screen, slotNum, snap.state, t, config);
        if (!spec) {
          return new Response('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>', { headers: SVG_HEADERS });
        }
        const svg = renderButtonSvg(spec.label, spec.active, spec.color, t.isLight, spec.sub);
        return new Response(svg, { headers: SVG_HEADERS });
      }

      if (url.pathname === '/api/act' && request.method === 'POST') {
        const cmd = (url.searchParams.get('cmd') ?? '').trim();
        const snap = await stub.getSnapshot(config.defaultScreen, config.defaultSkin);
        const telemetry = snap.telemetry ?? buildFallbackTelemetry(config.githubUsername);
        const evo = computeEvolution(telemetry, snap.state);
        const ping = readVisitorPing(request, config.location);
        ctx.waitUntil(stub.recordVisit(ping, config.defaultScreen, config.defaultSkin));
        const res = await stub.applyAction(cmd, ping.city, ping.country, evo, config.defaultScreen, config.defaultSkin);
        return Response.json(res, { headers: { 'Cache-Control': 'no-store' } });
      }

      if (url.pathname === '/act') {
        const rawCmd = (url.searchParams.get('cmd') ?? '').trim();
        const snap = await stub.getSnapshot(config.defaultScreen, config.defaultSkin);
        const telemetry = snap.telemetry ?? buildFallbackTelemetry(config.githubUsername);
        const evo = computeEvolution(telemetry, snap.state);
        const ping = readVisitorPing(request, config.location);

        ctx.waitUntil(stub.recordVisit(ping, config.defaultScreen, config.defaultSkin));

        let cmd = rawCmd;
        if (rawCmd.startsWith('slot:')) {
          const slotNum = parseSlotNumber(rawCmd.slice(5));
          if (!slotNum) {
            return Response.redirect(`https://github.com/${encodeURIComponent(config.githubUsername)}`, 302);
          }
          const t = resolveTheme(snap.state.skin, 'dark');
          const spec = resolveSlot(snap.state.screen, slotNum, snap.state, t, config);
          if (!spec) {
            return Response.redirect(`https://github.com/${encodeURIComponent(config.githubUsername)}`, 302);
          }
          if (spec.externalUrl) {
            return Response.redirect(spec.externalUrl, 302);
          }
          cmd = spec.cmd;
        }

        await stub.applyAction(cmd, ping.city, ping.country, evo, config.defaultScreen, config.defaultSkin);

        const target = `https://github.com/${encodeURIComponent(config.githubUsername)}`;
        return Response.redirect(target, 302);
      }

      if (url.pathname === '/') {
        return new Response(renderLandingHtml(url.origin, config.githubUsername, config.linkedinUrl), {
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      }

      return new Response('Not Found', { status: 404 });
    } catch (err) {
      console.log(JSON.stringify({ event: 'unhandled_error', path: url.pathname, message: String(err) }));
      return new Response('Internal Server Error', { status: 500 });
    }
  },
};
