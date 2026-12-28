import type { ProfileConfig, ScreenId, SkinId } from './types';

const VALID_SCREENS = new Set<ScreenId>(['overview', 'tech', 'radar', 'boss']);
const VALID_SKINS = new Set<SkinId>(['cyberpunk', 'swiss', 'crt', 'chrome']);

function safeUrl(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  try {
    const u = new URL(raw);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch {
    // invalid URL -> fall back
  }
  return fallback;
}

export interface WorkerEnv {
  PROFILE_WORLD: DurableObjectNamespace;
  GITHUB_TOKEN?: string;
  GITHUB_USERNAME?: string;
  DISPLAY_NAME?: string;
  TAGLINE?: string;
  LOCATION?: string;
  LINKEDIN_URL?: string;
  DEFAULT_SCREEN?: string;
  DEFAULT_SKIN?: string;
  INCLUDE_PRIVATE_METRICS?: string;
}

export function readConfig(env: WorkerEnv): ProfileConfig {
  const screenRaw = (env.DEFAULT_SCREEN ?? 'overview').toLowerCase() as ScreenId;
  const skinRaw = (env.DEFAULT_SKIN ?? 'cyberpunk').toLowerCase() as SkinId;
  const username = (env.GITHUB_USERNAME ?? 'SpangorBen').replace(/[^a-zA-Z0-9-]/g, '') || 'SpangorBen';

  return {
    githubUsername: username,
    displayName: env.DISPLAY_NAME?.trim() || username,
    tagline: env.TAGLINE?.trim() || 'Full-Stack Systems Architect & SaaS Builder',
    location: env.LOCATION?.trim() || 'Global Edge',
    linkedinUrl: safeUrl(env.LINKEDIN_URL, `https://github.com/${encodeURIComponent(username)}`),
    defaultScreen: VALID_SCREENS.has(screenRaw) ? screenRaw : 'overview',
    defaultSkin: VALID_SKINS.has(skinRaw) ? skinRaw : 'cyberpunk',
    includePrivateMetrics: (env.INCLUDE_PRIVATE_METRICS ?? 'true').toLowerCase() !== 'false',
  };
}
