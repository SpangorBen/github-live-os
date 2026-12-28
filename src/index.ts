import { readConfig, type WorkerEnv } from './config';
import { ProfileWorldDO } from './durable-object';
import { computeEvolution } from './evolution';
import { buildFallbackTelemetry, fetchGitHubTelemetry } from './github';
import { renderBossContent } from './render/boss';
import { renderOverviewContent } from './render/overview';
import { renderRadarContent } from './render/radar';
import { renderButtonSvg, renderDefs, renderHudBackdrop, renderHudForeground } from './render/shared';
import { renderTechMatrixContent } from './render/tech-matrix';
import { resolveTheme } from './render/themes';
import { parseSlotNumber, resolveSlot } from './slots';
import type {
  ActionResult,
  EvolutionSnapshot,
  GitHubTelemetry,
  ScreenId,
  SkinId,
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
  if (existing && existing.detectedTechs && Date.now() - existing.fetchedAt < TELEMETRY_TTL_MS) {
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

function buildReadmeSnippet(origin: string, username: string): string {
  const safeOrigin = origin.replace(/\/$/, '');
  return `<div align="center">

<a href="${safeOrigin}/act?cmd=screen:overview">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/viewport.svg?mode=light" />
    <img src="${safeOrigin}/viewport.svg?mode=dark" width="100%" alt="${username} Live OS" />
  </picture>
</a>

<br/><br/>

<a href="${safeOrigin}/act?cmd=screen:overview"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/btn.svg?id=screen:overview&mode=light" /><img src="${safeOrigin}/btn.svg?id=screen:overview&mode=dark" alt="01 Overview" /></picture></a>
<a href="${safeOrigin}/act?cmd=screen:tech"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/btn.svg?id=screen:tech&mode=light" /><img src="${safeOrigin}/btn.svg?id=screen:tech&mode=dark" alt="02 Tech Matrix" /></picture></a>
<a href="${safeOrigin}/act?cmd=screen:radar"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/btn.svg?id=screen:radar&mode=light" /><img src="${safeOrigin}/btn.svg?id=screen:radar&mode=dark" alt="03 Radar" /></picture></a>
<a href="${safeOrigin}/act?cmd=screen:boss"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/btn.svg?id=screen:boss&mode=light" /><img src="${safeOrigin}/btn.svg?id=screen:boss&mode=dark" alt="04 Hero vs Boss" /></picture></a>

<br/>

<a href="${safeOrigin}/act?cmd=slot:1"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/slot.svg?n=1&mode=light" /><img src="${safeOrigin}/slot.svg?n=1&mode=dark" alt="Action 1" /></picture></a>
<a href="${safeOrigin}/act?cmd=slot:2"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/slot.svg?n=2&mode=light" /><img src="${safeOrigin}/slot.svg?n=2&mode=dark" alt="Action 2" /></picture></a>
<a href="${safeOrigin}/act?cmd=slot:3"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/slot.svg?n=3&mode=light" /><img src="${safeOrigin}/slot.svg?n=3&mode=dark" alt="Action 3" /></picture></a>
<a href="${safeOrigin}/act?cmd=slot:4"><picture><source media="(prefers-color-scheme: light)" srcset="${safeOrigin}/slot.svg?n=4&mode=light" /><img src="${safeOrigin}/slot.svg?n=4&mode=dark" alt="Action 4" /></picture></a>

</div>`;
}

function renderLandingHtml(origin: string, username: string): string {
  const snippet = buildReadmeSnippet(origin, username)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${username} // GitHub Live OS</title>
  <style>
    body { margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; background: #0d1117; color: #e6edf3; padding: 24px; }
    .wrap { max-width: 920px; margin: 0 auto; }
    h1 { font-size: 18px; margin: 0 0 6px; color: #00f0ff; }
    p { font-size: 13px; color: #8b949e; margin: 0 0 18px; }
    .dock { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin: 12px 0; }
    pre { background: #161b22; border: 1px solid #30363d; border-radius: 8px; padding: 14px; overflow-x: auto; font-size: 12px; color: #c9d1d9; }
    .tag { display: inline-block; padding: 2px 8px; border-radius: 999px; background: #161b22; border: 1px solid #30363d; font-size: 11px; color: #4ade80; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>${username.toUpperCase()} // GITHUB LIVE OS <span class="tag">LIVE EDGE</span></h1>
    <p>Self-hostable animated GitHub Profile README OS powered by Cloudflare Workers + SQLite Durable Objects.</p>
    <img src="/viewport.svg?mode=dark" width="100%" style="border-radius:10px;border:1px solid #30363d;" alt="Live OS viewport" />
    <div class="dock">
      <a href="/act?cmd=screen:overview"><img src="/btn.svg?id=screen:overview" alt="Overview" /></a>
      <a href="/act?cmd=screen:tech"><img src="/btn.svg?id=screen:tech" alt="Tech Matrix" /></a>
      <a href="/act?cmd=screen:radar"><img src="/btn.svg?id=screen:radar" alt="Radar" /></a>
      <a href="/act?cmd=screen:boss"><img src="/btn.svg?id=screen:boss" alt="Hero vs Boss" /></a>
    </div>
    <div class="dock">
      <a href="/act?cmd=slot:1"><img src="/slot.svg?n=1" alt="Action 1" /></a>
      <a href="/act?cmd=slot:2"><img src="/slot.svg?n=2" alt="Action 2" /></a>
      <a href="/act?cmd=slot:3"><img src="/slot.svg?n=3" alt="Action 3" /></a>
      <a href="/act?cmd=slot:4"><img src="/slot.svg?n=4" alt="Action 4" /></a>
    </div>
    <h2 style="font-size:13px;margin:24px 0 8px;color:#e6edf3;">Drop into your GitHub Profile README.md:</h2>
    <pre>${snippet}</pre>
  </div>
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
        // STRICT PRIVACY: Only aggregate numbers & public counts — never private repo names or secrets!
        return Response.json({
          ok: true,
          username: config.githubUsername,
          dataSource: telemetry.dataSource,
          privateMetricsEnabled: telemetry.privateMetricsEnabled,
          publicRepoCount: telemetry.publicRepoCount,
          commits365: telemetry.commits365,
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
        const snap = await stub.getSnapshot(config.defaultScreen, config.defaultSkin);
        const telemetry = await ensureTelemetry(stub, snap.telemetry, env, config.githubUsername, config.includePrivateMetrics);
        const activeScreen = overrideScreen ?? snap.state.screen;
        const evo = computeEvolution(telemetry, snap.state);
        const t = resolveTheme(snap.state.skin, mode);
        const uid = `${t.id}-${activeScreen}`;

        // Count Camo image views without polluting the visitor radar with GitHub's Des Moines proxy servers.
        // Real visitor city pings are recorded on direct browser /act clicks and direct browser SVG views.
        const ua = request.headers.get('user-agent') ?? '';
        if (ua.toLowerCase().includes('github-camo')) {
          ctx.waitUntil(stub.incrementViews(config.defaultScreen, config.defaultSkin));
        } else if (!isBotOrCamo(ua)) {
          const ping = readVisitorPing(request, config.location);
          ctx.waitUntil(stub.recordVisit(ping, config.defaultScreen, config.defaultSkin));
        }

        const content =
          activeScreen === 'tech'
            ? renderTechMatrixContent(t, uid, snap.state.techLens, telemetry)
            : activeScreen === 'radar'
              ? renderRadarContent(t, uid, config, snap.state, snap.pings)
              : activeScreen === 'boss'
                ? renderBossContent(t, uid, telemetry, snap.state, evo)
                : renderOverviewContent(t, uid, config, telemetry, snap.state, evo, snap.pings);

        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 460" width="100%" role="img" aria-label="${config.displayName} GitHub Live OS">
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

      if (url.pathname === '/btn.svg') {
        const id = url.searchParams.get('id') ?? 'screen:overview';
        const mode = url.searchParams.get('mode') === 'light' ? 'light' : 'dark';
        const snap = await stub.getSnapshot(config.defaultScreen, config.defaultSkin);
        const t = resolveTheme(snap.state.skin, mode);
        const isLight = t.isLight;

        const map: Record<string, { label: string; active: boolean; color: string; sub?: string }> = {
          'screen:overview': { label: '01 OVERVIEW', active: snap.state.screen === 'overview', color: t.primary },
          'screen:tech': { label: '02 TECH MATRIX', active: snap.state.screen === 'tech', color: t.primary },
          'screen:radar': { label: '03 RADAR', active: snap.state.screen === 'radar', color: t.primary },
          'screen:boss': { label: '04 HERO vs BOSS', active: snap.state.screen === 'boss', color: '#EF4444' },
          'lens:all': { label: 'ALL SYSTEMS', active: snap.state.techLens === 'all', color: t.primary },
          'lens:frontend': { label: 'FRONTEND -> EDGE', active: snap.state.techLens === 'frontend', color: t.primary },
          'lens:java': { label: 'BACKEND & API', active: snap.state.techLens === 'java', color: t.amber },
          'lens:cloud': { label: 'DATA & INFRA', active: snap.state.techLens === 'cloud', color: t.emerald },
          assist: { label: 'ASSIST HERO', active: false, color: '#0EA5E9', sub: 'Co-op Strike' },
          crit: { label: 'OVERCLOCK CRIT', active: false, color: '#F97316', sub: `+${snap.state.partyBuff}% Buff` },
          shield: { label: 'FORTIFY SHIELD', active: false, color: '#22C55E', sub: '+200 SHD' },
          overclock: { label: 'OVERCLOCK +10%', active: false, color: t.secondary },
          spectrum: { label: 'SHIFT SPECTRUM', active: false, color: t.primary },
          ping: { label: 'PING RADAR', active: false, color: t.accent },
          linkedin: { label: 'CONNECT ->', active: false, color: t.secondary },
        };

        const btn = map[id] ?? { label: 'LIVE OS', active: false, color: t.primary };
        const svg = renderButtonSvg(btn.label, btn.active, btn.color, isLight, btn.sub);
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

      if (url.pathname === '/act') {
        const rawCmd = (url.searchParams.get('cmd') ?? '').trim();
        const snap = await stub.getSnapshot(config.defaultScreen, config.defaultSkin);
        const telemetry = snap.telemetry ?? buildFallbackTelemetry(config.githubUsername);
        const evo = computeEvolution(telemetry, snap.state);
        const ping = readVisitorPing(request, config.location);

        // Clicking a README button hits the Worker directly from the visitor's browser — record real geo!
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
            // Strictly validated owner-configured URL (never user input)
            return Response.redirect(spec.externalUrl, 302);
          }
          cmd = spec.cmd;
        }

        await stub.applyAction(cmd, ping.city, ping.country, evo, config.defaultScreen, config.defaultSkin);

        // Strictly redirect back to the owner's GitHub profile (never open redirect)
        const target = `https://github.com/${encodeURIComponent(config.githubUsername)}`;
        return Response.redirect(target, 302);
      }

      if (url.pathname === '/') {
        return new Response(renderLandingHtml(url.origin, config.githubUsername), {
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
