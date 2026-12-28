import type { ProfileConfig, ScreenId, ThemePalette, WorldState } from './types';

export interface SlotSpec {
  cmd: string;
  label: string;
  sub?: string;
  active: boolean;
  color: string;
  externalUrl?: string;
}

export type SlotNumber = 1 | 2 | 3 | 4;

export function parseSlotNumber(raw: string | null): SlotNumber | null {
  if (raw === '1') return 1;
  if (raw === '2') return 2;
  if (raw === '3') return 3;
  if (raw === '4') return 4;
  return null;
}

/**
 * Resolves the 4 contextual bottom-row button slots based on the currently active screen.
 * Shared by both GET /slot.svg?n=1..4 and GET /act?cmd=slot:1..4 so visuals & actions stay in lockstep.
 */
export function resolveSlot(
  screen: ScreenId,
  slotNum: SlotNumber,
  state: WorldState,
  theme: ThemePalette,
  config: ProfileConfig
): SlotSpec | null {
  if (screen === 'boss') {
    if (slotNum === 1) return { cmd: 'assist', label: 'ASSIST HERO', sub: 'Co-op Strike', active: true, color: '#0EA5E9' };
    if (slotNum === 2) return { cmd: 'crit', label: 'OVERCLOCK CRIT', sub: `+${state.partyBuff}% Buff`, active: true, color: '#F97316' };
    if (slotNum === 3) return { cmd: 'shield', label: 'FORTIFY SHIELD', sub: '+200 SHD', active: true, color: '#22C55E' };
    return null;
  }

  if (screen === 'tech') {
    if (slotNum === 1) return { cmd: 'lens:all', label: 'ALL SYSTEMS', active: state.techLens === 'all', color: theme.primary };
    if (slotNum === 2) return { cmd: 'lens:frontend', label: 'FRONTEND -> EDGE', active: state.techLens === 'frontend', color: theme.primary };
    if (slotNum === 3) return { cmd: 'lens:java', label: 'JAVA MICROSERV', active: state.techLens === 'java', color: theme.amber };
    return { cmd: 'lens:cloud', label: 'DATA & CLOUD', active: state.techLens === 'cloud', color: theme.emerald };
  }

  if (screen === 'radar') {
    if (slotNum === 1) return { cmd: 'ping', label: 'PING MY CITY', active: false, color: theme.primary };
    if (slotNum === 2) return { cmd: 'spectrum', label: 'SHIFT SPECTRUM', active: false, color: theme.secondary };
    if (slotNum === 3) return null;
    return { cmd: 'linkedin', label: 'CONNECT ->', active: false, color: theme.secondary, externalUrl: config.linkedinUrl };
  }

  // Default: overview
  if (slotNum === 1) return { cmd: 'overclock', label: 'OVERCLOCK +10%', active: false, color: theme.secondary };
  if (slotNum === 2) return { cmd: 'spectrum', label: 'SHIFT SPECTRUM', active: false, color: theme.primary };
  if (slotNum === 3) return { cmd: 'ping', label: 'PING RADAR', active: false, color: theme.accent };
  return { cmd: 'linkedin', label: 'CONNECT ->', active: false, color: theme.secondary, externalUrl: config.linkedinUrl };
}
