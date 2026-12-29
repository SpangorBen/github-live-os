import { BOSS_SPRITES, HERO_SPRITES } from '../assets/sprites';
import type { EvolutionSnapshot, GitHubTelemetry, ThemePalette, WorldState } from '../types';
import { escXml } from './shared';

function renderStagePips(x: number, y: number, stage: 1 | 2 | 3, color: string, muted: string): string {
  return [1, 2, 3]
    .map(
      (i) =>
        `<circle cx="${x + (i - 1) * 11}" cy="${y}" r="3.6" fill="${i <= stage ? color : 'transparent'}" stroke="${i <= stage ? color : muted}" stroke-width="1.2"/>`
    )
    .join('');
}

export function renderBossContent(
  t: ThemePalette,
  uid: string,
  telemetry: GitHubTelemetry,
  state: WorldState,
  evo: EvolutionSnapshot,
  showcase = false
): string {
  const heroHpPct = Math.max(0, evo.heroHp / evo.heroMaxHp);
  const bossHpPct = Math.max(0, evo.bossHp / evo.bossMaxHp);
  const bossSegs = 22;
  const bossFilled = Math.round(bossHpPct * bossSegs);
  const bugCount = Math.min(telemetry.openBugs, 5);

  const hx = 182 - evo.heroMeta.w / 2;
  const hy = 366 - evo.heroMeta.h;
  const bx = 692 - evo.bossMeta.w / 2;
  const by = 366 - evo.bossMeta.h;

  let heroAura = `<ellipse cx="182" cy="364" rx="${evo.heroStage === 1 ? 56 : evo.heroStage === 2 ? 84 : 104}" ry="12" fill="${t.isLight ? '#0F172A' : '#000000'}" opacity="${t.isLight ? '0.16' : '0.45'}"/>`;
  if (evo.heroStage === 2) {
    heroAura += `<polygon points="86,214 97,220 97,232 86,238 75,232 75,220" fill="rgba(0,240,255,0.22)" stroke="#00F0FF" stroke-width="1.5"/><polygon points="278,200 289,206 289,218 278,224 267,218 267,206" fill="rgba(0,240,255,0.22)" stroke="#00F0FF" stroke-width="1.5"/>`;
  }
  if (evo.heroStage === 3) {
    heroAura += `<g transform="translate(182,248)"><circle r="102" fill="none" stroke="#FACC15" stroke-width="1.8" stroke-dasharray="28 14" opacity="0.82" filter="url(#glow-${uid})"><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="10s" repeatCount="indefinite"/></circle><circle r="86" fill="none" stroke="#00F0FF" stroke-width="1.4" stroke-dasharray="14 10" opacity="0.78"><animateTransform attributeName="transform" type="rotate" from="360" to="0" dur="7s" repeatCount="indefinite"/></circle></g>`;
  }
  if (evo.heroAegisActive) {
    heroAura += `<ellipse cx="182" cy="${366 - evo.heroMeta.h / 2}" rx="${(evo.heroMeta.w * 0.56).toFixed(1)}" ry="${(evo.heroMeta.h * 0.54).toFixed(1)}" fill="${t.isLight ? 'rgba(14,165,233,0.06)' : 'rgba(0,240,255,0.07)'}" stroke="${t.isLight ? '#0284C7' : '#00F0FF'}" stroke-width="1.4" stroke-dasharray="8 6" opacity="0.7"/>`;
  }

  let bossAura = `<ellipse cx="692" cy="364" rx="${evo.bossStage === 1 ? 62 : evo.bossStage === 2 ? 96 : 122}" ry="13" fill="${t.isLight ? '#0F172A' : '#000000'}" opacity="${t.isLight ? '0.16' : '0.48'}"/>`;
  if (evo.bossStage === 3) {
    bossAura += `<g transform="translate(692,246)"><circle r="118" fill="none" stroke="#FACC15" stroke-width="2" stroke-dasharray="30 14" opacity="0.84" filter="url(#glow-${uid})"><animateTransform attributeName="transform" type="rotate" from="360" to="0" dur="9s" repeatCount="indefinite"/></circle><circle r="102" fill="none" stroke="#EF4444" stroke-width="1.8" stroke-dasharray="16 12" opacity="0.8"><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="6s" repeatCount="indefinite"/></circle></g>`;
  }

  const entropyDome = evo.entropyActive
    ? `<ellipse cx="692" cy="${366 - evo.bossMeta.h / 2}" rx="${(evo.bossMeta.w * 0.54).toFixed(1)}" ry="${(evo.bossMeta.h * 0.54).toFixed(1)}" fill="${t.isLight ? 'rgba(126,34,206,0.08)' : 'rgba(168,85,247,0.12)'}" stroke="#A855F7" stroke-width="1.8" stroke-dasharray="10 6" filter="url(#glow-${uid})"/>`
    : '';

  const bugDrones = Array.from({ length: bugCount }, (_, i) => {
    const angle = (i / Math.max(1, bugCount)) * Math.PI * 2;
    const dx = (692 + Math.cos(angle) * 112).toFixed(1);
    const dy = (254 + Math.sin(angle) * 72).toFixed(1);
    return `<g><circle cx="${dx}" cy="${dy}" r="6.5" fill="${t.isLight ? '#FEE2E2' : '#450A0A'}" stroke="#F59E0B" stroke-width="1.4"/><circle cx="${dx}" cy="${dy}" r="2.5" fill="#EF4444"/><animateTransform attributeName="transform" type="rotate" from="${Math.round((angle * 180) / Math.PI)} 692 254" to="${Math.round((angle * 180) / Math.PI) + 360} 692 254" dur="${(5 + i * 0.6).toFixed(1)}s" repeatCount="indefinite"/></g>`;
  }).join('');

  const ciBolts = evo.enraged
    ? `<path d="M626,170 L648,196 L632,212 L658,246" fill="none" stroke="#EF4444" stroke-width="2.5" stroke-linecap="round" filter="url(#glow-${uid})" class="bolt-flicker-${uid}"/><path d="M760,176 L738,204 L754,220 L730,252" fill="none" stroke="#F97316" stroke-width="2.2" stroke-linecap="round" filter="url(#glow-${uid})" class="bolt-flicker-${uid}"/>`
    : '';

  return `
    <g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">
      <path d="M22,20 L374,20 L386,32 L386,112 L374,124 L22,124 L14,116 L14,28 Z" fill="${t.isLight ? 'rgba(255,255,255,0.95)' : 'rgba(8,22,40,0.90)'}" stroke="${evo.heroStage === 3 ? '#FACC15' : t.isLight ? '#0284C7' : '#00F0FF'}" stroke-width="1.6"/>
      <text x="28" y="40" font-size="11.2" font-weight="800" fill="${t.isLight ? '#0369A1' : evo.heroStage === 3 ? '#FDE047' : '#7DD3FC'}">${evo.heroMeta.name}</text>
      <text x="372" y="40" text-anchor="end" font-size="11.2" font-weight="800" fill="${t.text}">LV.${evo.heroLevel}</text>
      ${renderStagePips(34, 53, evo.heroStage, evo.heroStage === 3 ? '#FACC15' : '#00F0FF', t.muted)}
      <text x="72" y="56.5" font-size="8.4" font-weight="700" fill="${t.muted}">STAGE ${evo.heroStage} ${evo.heroMeta.rank} · ${evo.heroMeta.nextLabel}</text>

      <rect x="28" y="65" width="344" height="13" rx="3" fill="${t.isLight ? '#E0F2FE' : '#0C192C'}" stroke="#0EA5E9" stroke-width="0.8"/>
      <rect x="29" y="66" width="${Math.max(4, Math.round(heroHpPct * 342))}" height="11" rx="2" fill="url(#hpHero-${uid})"/>
      <text x="34" y="74.8" font-size="8.2" font-weight="700" fill="#FFFFFF">HP ${evo.heroHp.toLocaleString()} / ${evo.heroMaxHp.toLocaleString()}</text>
      <rect x="308" y="66.5" width="62" height="10" rx="2" fill="${t.isLight ? 'rgba(255,255,255,0.92)' : 'rgba(5,12,24,0.84)'}"/>
      <text x="366" y="74.3" text-anchor="end" font-size="8.0" font-weight="800" fill="${t.isLight ? '#0369A1' : '#7DD3FC'}">SHD +${evo.heroShield}</text>

      <rect x="28" y="84" width="344" height="8" rx="2" fill="${t.isLight ? '#ECFDF5' : '#0B1E1A'}" stroke="${t.emerald}" stroke-width="0.6"/>
      <rect x="29" y="85" width="${Math.max(4, Math.round(evo.heroStageProgress * 342))}" height="6" rx="1.5" fill="url(#xpGrad-${uid})"/>
      <text x="28" y="110" font-size="8.4" font-weight="700" fill="${evo.streakOverdrive ? '#FACC15' : t.muted}">🔥 ${telemetry.streakDays}d STREAK${evo.streakOverdrive ? ' (OVERDRIVE)' : ''}</text>
      <text x="372" y="110" text-anchor="end" font-size="8.4" font-weight="700" fill="${evo.heroAegisActive ? '#22C55E' : t.muted}">${evo.heroAegisActive ? '✓ CI AEGIS' : '○ NO AEGIS'}</text>

      <polygon points="440,30 474,50 474,92 440,112 406,92 406,50" fill="${t.isLight ? '#FFFFFF' : '#111827'}" stroke="${t.secondary}" stroke-width="2" filter="url(#glow-${uid})"/>
      <text x="440" y="75" text-anchor="middle" font-size="18" font-weight="900" fill="${t.text}">VS</text>
      <text x="440" y="92" text-anchor="middle" font-size="8.0" font-weight="700" fill="${t.muted}">AUTO-EVO</text>

      <path d="M506,20 L858,20 L866,28 L866,116 L858,124 L506,124 L494,112 L494,32 Z" fill="${t.isLight ? 'rgba(255,255,255,0.95)' : 'rgba(28,11,20,0.90)'}" stroke="${evo.bossStage === 3 ? '#FACC15' : '#EF4444'}" stroke-width="1.6"/>
      <text x="508" y="40" font-size="11.2" font-weight="800" fill="${t.isLight ? '#991B1B' : evo.bossStage === 3 ? '#FDE047' : '#FECACA'}">${evo.bossMeta.name}</text>
      <text x="852" y="40" text-anchor="end" font-size="11.2" font-weight="800" fill="${t.isLight ? '#DC2626' : '#FCA5A5'}">LV.${evo.bossLevel}</text>
      ${renderStagePips(514, 53, evo.bossStage, evo.bossStage === 3 ? '#FACC15' : '#EF4444', t.muted)}
      <text x="552" y="56.5" font-size="8.4" font-weight="700" fill="${t.muted}">STAGE ${evo.bossStage} ${evo.bossMeta.rank} · ${evo.bossMeta.nextLabel}</text>

      <rect x="508" y="65" width="344" height="15" rx="3" fill="${t.isLight ? '#FEE2E2' : '#18080E'}" stroke="#EF4444" stroke-width="0.9"/>
      ${Array.from({ length: bossSegs }, (_, i) => `<rect x="${511 + i * 15.4}" y="67.5" width="12.6" height="10" rx="1.5" fill="${i < bossFilled ? `url(#hpBoss-${uid})` : t.isLight ? '#FECACA' : '#2D141C'}" opacity="${i < bossFilled ? '0.96' : '0.45'}"/>`).join('')}
      <text x="508" y="92" font-size="8.4" font-weight="700" fill="${t.text}">HP ${evo.bossHp.toLocaleString()} / ${evo.bossMaxHp.toLocaleString()}</text>
      <text x="852" y="92" text-anchor="end" font-size="8.4" font-weight="700" fill="#EF4444">${Math.round(bossHpPct * 100)}%</text>

      <text x="508" y="110" font-size="8.2" font-weight="700" fill="${evo.enraged ? '#EF4444' : t.muted}">${evo.enraged ? `[ ENRAGED ×${telemetry.failedCI} ]` : '[ CALM ]'}</text>
      <text x="614" y="110" font-size="8.2" font-weight="700" fill="${telemetry.openBugs > 0 ? '#F59E0B' : t.muted}">[ BUGS ×${telemetry.openBugs} ]</text>
      <text x="712" y="110" font-size="8.2" font-weight="700" fill="${evo.entropyActive ? '#A855F7' : t.muted}">${evo.entropyActive ? '[ ENTROPY SHD ]' : `[ IDLE ${telemetry.idleDays}d ]`}</text>
    </g>

    <g class="fighter-idle-${uid}">
      ${heroAura}
      <image x="${hx.toFixed(1)}" y="${hy.toFixed(1)}" width="${evo.heroMeta.w}" height="${evo.heroMeta.h}" preserveAspectRatio="xMidYMax meet" href="${HERO_SPRITES[evo.heroStage]}"/>
    </g>

    <g class="fighter-idle-b-${uid}">
      ${bossAura}
      ${entropyDome}
      <g transform="translate(1384,0) scale(-1,1)">
        <image x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${evo.bossMeta.w}" height="${evo.bossMeta.h}" preserveAspectRatio="xMidYMax meet" href="${BOSS_SPRITES[evo.bossStage]}"/>
      </g>
      ${bugDrones}
      ${ciBolts}
    </g>

    <g font-family="ui-monospace, SFMono-Regular, Menlo, monospace">
      <rect x="344" y="230" width="192" height="42" rx="6" fill="${t.isLight ? 'rgba(255,255,255,0.92)' : 'rgba(9,14,28,0.86)'}" stroke="${showcase ? (evo.heroStage === 3 ? '#FACC15' : '#00F0FF') : state.lastCombatColor}" stroke-width="1.3"/>
      <text x="440" y="249" text-anchor="middle" font-size="10.4" font-weight="800" fill="${showcase ? (t.isLight ? '#0284C7' : evo.heroStage === 3 ? '#FACC15' : '#00F0FF') : t.isLight && state.lastCombatColor === '#00F0FF' ? '#0284C7' : state.lastCombatColor}">${escXml(showcase ? `${evo.heroMeta.rank} vs ${evo.bossMeta.rank}` : state.lastCombatPopup)}</text>
      <text x="440" y="263" text-anchor="middle" font-size="8.0" font-weight="600" fill="${t.muted}">${escXml(showcase ? `CI ${telemetry.greenCI}✓/${telemetry.failedCI}✗ · BUGS ${telemetry.openBugs}` : `PARTY BUFF: +${state.partyBuff}% CRIT`)}</text>
    </g>
  `;
}
