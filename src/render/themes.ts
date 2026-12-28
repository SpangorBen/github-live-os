import type { SkinId, ThemePalette } from '../types';

export const SKINS: Record<SkinId, ThemePalette> = {
  cyberpunk: {
    id: 'cyberpunk',
    name: 'Obsidian Cyberpunk',
    tag: 'CYBER-01',
    bg: '#050914',
    bg2: '#0B1328',
    panel: 'rgba(9, 17, 36, 0.85)',
    panelBorder: '#1E3A5F',
    grid: '#13264A',
    primary: '#00F0FF',
    secondary: '#A855F7',
    accent: '#FF2E93',
    emerald: '#10F5A0',
    amber: '#FBBF24',
    text: '#E6F4FF',
    muted: '#7B93B8',
    scanOpacity: '0.10',
    glowStd: '2.8',
    isLight: false,
  },
  swiss: {
    id: 'swiss',
    name: 'Swiss Sci-Fi HUD',
    tag: 'SWISS-02',
    bg: '#0A0B0E',
    bg2: '#13161C',
    panel: 'rgba(20, 23, 30, 0.88)',
    panelBorder: '#2C323D',
    grid: '#1C2029',
    primary: '#C6FF00',
    secondary: '#F8FAFC',
    accent: '#38BDF8',
    emerald: '#4ADE80',
    amber: '#FACC15',
    text: '#F8FAFC',
    muted: '#8B95A5',
    scanOpacity: '0.05',
    glowStd: '1.8',
    isLight: false,
  },
  crt: {
    id: 'crt',
    name: 'Retro CRT Phosphor',
    tag: 'CRT-03',
    bg: '#030A05',
    bg2: '#07160B',
    panel: 'rgba(6, 20, 10, 0.88)',
    panelBorder: '#174B27',
    grid: '#0D2B16',
    primary: '#00FF66',
    secondary: '#FFB000',
    accent: '#39FF14',
    emerald: '#00FF66',
    amber: '#FFB000',
    text: '#C8FFD9',
    muted: '#5CA674',
    scanOpacity: '0.22',
    glowStd: '3.2',
    isLight: false,
  },
  chrome: {
    id: 'chrome',
    name: 'Liquid Chrome',
    tag: 'CHROME-04',
    bg: '#090B12',
    bg2: '#151926',
    panel: 'rgba(18, 22, 36, 0.84)',
    panelBorder: '#3B425E',
    grid: '#1D2235',
    primary: '#38BDF8',
    secondary: '#E879F9',
    accent: '#E2E8F0',
    emerald: '#67E8F9',
    amber: '#FCD34D',
    text: '#F1F5F9',
    muted: '#94A3B8',
    scanOpacity: '0.08',
    glowStd: '2.5',
    isLight: false,
  },
};

export const BLUEPRINT_THEME: ThemePalette = {
  id: 'blueprint',
  name: 'CAD Blueprint',
  tag: 'CAD-ISO',
  bg: '#F8FAFC',
  bg2: '#EFF6FF',
  panel: 'rgba(255, 255, 255, 0.94)',
  panelBorder: '#93C5FD',
  grid: '#DBEAFE',
  primary: '#1D4ED8',
  secondary: '#0F172A',
  accent: '#0284C7',
  emerald: '#059669',
  amber: '#D97706',
  text: '#0F172A',
  muted: '#475569',
  scanOpacity: '0.0',
  glowStd: '0.0',
  isLight: true,
};

export function resolveTheme(skin: SkinId, mode: 'dark' | 'light'): ThemePalette {
  return mode === 'light' ? BLUEPRINT_THEME : SKINS[skin] ?? SKINS.cyberpunk;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mixColor(hexA: string, hexB: string, f: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * f)},${Math.round(a[1] + (b[1] - a[1]) * f)},${Math.round(a[2] + (b[2] - a[2]) * f)})`;
}
