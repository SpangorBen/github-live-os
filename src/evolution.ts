import type { EvolutionSnapshot, EvolutionStageMeta, GitHubTelemetry, WorldState } from './types';

function heroStageMeta(stage: 1 | 2 | 3): EvolutionStageMeta {
  if (stage === 3) {
    return { stage: 3, name: 'OVERCLOCK ARCHON', rank: 'APEX', w: 275, h: 228, nextLabel: 'MAX APEX' };
  }
  if (stage === 2) {
    return { stage: 2, name: 'CYBER PALADIN', rank: 'ADULT', w: 235, h: 205, nextLabel: 'NEXT: LV.25' };
  }
  return { stage: 1, name: 'SPARK SQUIRE', rank: 'BABY', w: 165, h: 165, nextLabel: 'NEXT: LV.10' };
}

function bossStageMeta(stage: 1 | 2 | 3): EvolutionStageMeta {
  if (stage === 3) {
    return { stage: 3, name: 'OMEGA LEVIATHAN', rank: 'APEX', w: 295, h: 232, nextLabel: 'MAX APEX' };
  }
  if (stage === 2) {
    return { stage: 2, name: 'LEGACY MONOLITH', rank: 'ADULT', w: 255, h: 210, nextLabel: 'NEXT: LV.25' };
  }
  return { stage: 1, name: 'GLITCH WYRMLING', rank: 'BABY', w: 175, h: 155, nextLabel: 'NEXT: LV.10' };
}

/**
 * Pure deterministic Baby -> Adult -> Apex evolution engine driven strictly by GitHub telemetry.
 * - LV. 1–9  : Stage 1 (BABY)
 * - LV. 10–24: Stage 2 (ADULT)
 * - LV. 25+  : Stage 3 (APEX)
 */
export function computeEvolution(telemetry: GitHubTelemetry, state: WorldState): EvolutionSnapshot {
  const heroXp =
    telemetry.commits365 * 5 +
    telemetry.streakDays * 35 +
    telemetry.greenCI * 30 +
    telemetry.closedIssues * 40 +
    telemetry.mergedPRs * 50;

  const heroLevel = Math.max(1, Math.floor(Math.sqrt(heroXp / 18)));
  const heroStage: 1 | 2 | 3 = heroLevel >= 25 ? 3 : heroLevel >= 10 ? 2 : 1;
  const heroMeta = heroStageMeta(heroStage);

  const heroMaxHp = 1200 + heroLevel * 180;
  const heroHp = Math.max(250, heroMaxHp - telemetry.failedCI * 90 - telemetry.openBugs * 40);
  const heroAegisActive = telemetry.greenCI > 0 && telemetry.failedCI === 0;
  const heroShield = (heroAegisActive ? telemetry.greenCI * 15 : 0) + state.bonusShield;
  const streakOverdrive = telemetry.streakDays >= 7;

  const nextThresholdLevel = heroStage === 1 ? 10 : heroStage === 2 ? 25 : heroLevel;
  const prevThresholdXp = heroStage === 1 ? 0 : heroStage === 2 ? 10 * 10 * 18 : 25 * 25 * 18;
  const nextThresholdXp = heroStage === 3 ? Math.max(heroXp, 1) : nextThresholdLevel * nextThresholdLevel * 18;
  const heroStageProgress =
    heroStage === 3 ? 1 : Math.max(0.04, Math.min(1, (heroXp - prevThresholdXp) / (nextThresholdXp - prevThresholdXp)));

  const bossThreat =
    telemetry.openBugs * 320 +
    telemetry.failedCI * 480 +
    telemetry.idleDays * 400 +
    state.bossesSlain * 450;

  const bossLevel = Math.max(1, Math.floor(Math.sqrt(bossThreat / 16)));
  const bossStage: 1 | 2 | 3 = bossLevel >= 25 ? 3 : bossLevel >= 10 ? 2 : 1;
  const bossMeta = bossStageMeta(bossStage);

  const bossMaxHp = 18000 + bossLevel * 4800;
  const bossHp = Math.max(0, bossMaxHp - (state.bonusBossDamage % bossMaxHp));
  const enraged = telemetry.failedCI > 0;
  const entropyActive = telemetry.idleDays >= 2;

  return {
    heroXp,
    heroLevel,
    heroStage,
    heroMeta,
    heroHp,
    heroMaxHp,
    heroAegisActive,
    heroShield,
    streakOverdrive,
    heroStageProgress,
    bossThreat,
    bossLevel,
    bossStage,
    bossMeta,
    bossHp: bossHp === 0 ? bossMaxHp : bossHp,
    bossMaxHp,
    enraged,
    entropyActive,
  };
}
