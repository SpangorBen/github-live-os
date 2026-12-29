import type { FeaturedPublicRepo, GitHubTelemetry } from './types';

export interface RawRepoNode {
  name: string;
  description: string | null;
  isPrivate: boolean;
  isFork?: boolean;
  stargazerCount?: number;
  pushedAt?: string | null;
  primaryLanguage?: { name: string } | null;
  languages?: { edges?: Array<{ size: number; node?: { name: string } | null }> };
  repositoryTopics?: { nodes?: Array<{ topic?: { name: string } | null }> };
  rootTree?: { entries?: Array<{ name: string }> } | null;
  defaultBranchRef?: { target?: { history?: { totalCount: number } } | null } | null;
  openBugIssues?: { totalCount: number };
  openIssues?: { totalCount: number };
}

export interface RawGraphQLUser {
  login: string;
  contributionsCollection: {
    totalCommitContributions: number;
    restrictedContributionsCount: number;
    totalPullRequestContributions: number;
    contributionCalendar: {
      totalContributions: number;
      weeks: Array<{ contributionDays: Array<{ contributionCount: number; date: string }> }>;
    };
  };
  closedIssues?: { totalCount: number };
  mergedPRs?: { totalCount: number };
  repositories: {
    totalCount?: number;
    nodes: RawRepoNode[];
  };
  publicRepos?: { totalCount: number };
}

const UA = 'github-live-os-worker/1.0';

const ROOT_ENTRY_TECH_MAP: Record<string, string> = {
  'next.config.js': 'Next.js',
  'next.config.mjs': 'Next.js',
  'next.config.ts': 'Next.js',
  'angular.json': 'Angular',
  'vite.config.ts': 'Vite',
  'vite.config.js': 'Vite',
  'vite.config.mjs': 'Vite',
  'tailwind.config.js': 'Tailwind',
  'tailwind.config.ts': 'Tailwind',
  'tailwind.config.cjs': 'Tailwind',
  'postcss.config.mjs': 'Tailwind',
  'wrangler.jsonc': 'CF Workers',
  'wrangler.toml': 'CF Workers',
  'wrangler.json': 'CF Workers',
  dockerfile: 'Docker',
  'docker-compose.yml': 'Docker',
  'docker-compose.yaml': 'Docker',
  'compose.yml': 'Docker',
  'compose.yaml': 'Docker',
  'pom.xml': 'Spring / JVM',
  'build.gradle': 'Spring / JVM',
  'build.gradle.kts': 'Spring / JVM',
  'package.json': 'Node.js',
  supabase: 'Supabase',
  prisma: 'Prisma',
  'drizzle.config.ts': 'Drizzle',
  'vercel.json': 'Vercel',
  'cargo.toml': 'Rust',
  'go.mod': 'Go',
  'requirements.txt': 'Python',
  'pyproject.toml': 'Python',
  'composer.json': 'Laravel / PHP',
  artisan: 'Laravel / PHP',
  '.github': 'GH Actions',
  'terraform.tf': 'Terraform',
  'main.tf': 'Terraform',
  'k8s': 'Kubernetes',
  'kubernetes': 'Kubernetes',
  'nginx.conf': 'Nginx',
};

const TOPIC_TECH_MAP: Record<string, string> = {
  react: 'React',
  reactjs: 'React',
  nextjs: 'Next.js',
  'next-js': 'Next.js',
  angular: 'Angular',
  vue: 'Vue',
  vuejs: 'Vue',
  svelte: 'Svelte',
  sveltekit: 'Svelte',
  astro: 'Astro',
  tailwind: 'Tailwind',
  tailwindcss: 'Tailwind',
  vite: 'Vite',
  flutter: 'Flutter',
  spring: 'Spring / JVM',
  springboot: 'Spring / JVM',
  'spring-boot': 'Spring / JVM',
  nestjs: 'NestJS',
  express: 'Express',
  fastapi: 'FastAPI',
  django: 'Django',
  laravel: 'Laravel / PHP',
  kafka: 'Kafka',
  'apache-kafka': 'Kafka',
  keycloak: 'Keycloak',
  microservices: 'API Gateway',
  graphql: 'GraphQL',
  grpc: 'gRPC',
  socketio: 'Socket.io',
  'socket-io': 'Socket.io',
  websockets: 'Socket.io',
  websocket: 'Socket.io',
  docker: 'Docker',
  kubernetes: 'Kubernetes',
  k8s: 'Kubernetes',
  terraform: 'Terraform',
  postgresql: 'PostgreSQL',
  postgres: 'PostgreSQL',
  mysql: 'MySQL',
  mongodb: 'MongoDB',
  mongo: 'MongoDB',
  redis: 'Redis',
  sqlite: 'SQLite',
  supabase: 'Supabase',
  firebase: 'Firebase',
  prisma: 'Prisma',
  drizzle: 'Drizzle',
  cloudflare: 'CF Workers',
  'cloudflare-workers': 'CF Workers',
  vercel: 'Vercel',
  nginx: 'Nginx',
  'github-actions': 'GH Actions',
};

export function computeStreakAndIdle(dailyCommits: number[]): { streakDays: number; idleDays: number } {
  if (dailyCommits.length === 0) return { streakDays: 0, idleDays: 0 };

  let idleDays = 0;
  for (let i = dailyCommits.length - 1; i >= 0; i--) {
    if (dailyCommits[i] > 0) break;
    idleDays++;
  }

  let startIdx = dailyCommits.length - 1;
  if (dailyCommits[startIdx] === 0 && startIdx > 0 && dailyCommits[startIdx - 1] > 0) {
    startIdx--;
  }

  let streakDays = 0;
  for (let i = startIdx; i >= 0; i--) {
    if (dailyCommits[i] > 0) streakDays++;
    else break;
  }

  return { streakDays, idleDays };
}

/**
 * STRICT PRIVACY SANITIZER:
 * Aggregates language bytes, detected framework/infra counts, bug counts, and push recency
 * across public (+ optional private) repos, while guaranteeing that NO private repo name,
 * description, raw filename, URL, or issue title can ever leave this function.
 */
export function sanitizeGraphQLUser(
  data: RawGraphQLUser,
  includePrivate: boolean,
  ciCounts: { greenCI: number; failedCI: number }
): GitHubTelemetry {
  const days = data.contributionsCollection.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .sort((a, b) => a.date.localeCompare(b.date));

  const dailyCommits = days.map((d) => Math.max(0, d.contributionCount));
  const { streakDays, idleDays: calendarIdle } = computeStreakAndIdle(dailyCommits);

  const languageBytes: Record<string, number> = {};
  const detectedTechs: Record<string, number> = {};
  const publicFeaturedRepos: FeaturedPublicRepo[] = [];
  let openBugs = 0;
  let latestPushMs = 0;
  let publicCountSeen = 0;
  let totalRepoCommits = 0;

  for (const repo of data.repositories.nodes ?? []) {
    if (repo.isPrivate && !includePrivate) continue;

    if (!repo.isFork) {
      totalRepoCommits += Math.max(0, repo.defaultBranchRef?.target?.history?.totalCount ?? 0);
    }

    if (!repo.isPrivate) {
      publicCountSeen++;
      if (publicFeaturedRepos.length < 4) {
        publicFeaturedRepos.push({
          name: String(repo.name).slice(0, 48),
          lang: repo.primaryLanguage?.name || 'Code',
          desc: (repo.description || 'Public engineering repository').slice(0, 96),
          stars: repo.stargazerCount ?? 0,
        });
      }
    }

    if (repo.pushedAt) {
      const ms = Date.parse(repo.pushedAt);
      if (Number.isFinite(ms) && ms > latestPushMs) latestPushMs = ms;
    }

    // Aggregate language bytes only — never attach repo names
    for (const edge of repo.languages?.edges ?? []) {
      const langName = edge.node?.name;
      if (langName && edge.size > 0) {
        languageBytes[langName] = (languageBytes[langName] ?? 0) + edge.size;
      }
    }

    // Deduplicate detected techs per repo so one repo counts at most once per tech
    const repoTechSet = new Set<string>();
    for (const entry of repo.rootTree?.entries ?? []) {
      const mapped = ROOT_ENTRY_TECH_MAP[entry.name.toLowerCase()];
      if (mapped) repoTechSet.add(mapped);
    }
    for (const tn of repo.repositoryTopics?.nodes ?? []) {
      const rawTopic = tn.topic?.name?.toLowerCase();
      if (!rawTopic) continue;
      const mapped = TOPIC_TECH_MAP[rawTopic];
      if (mapped) repoTechSet.add(mapped);
    }
    for (const tech of repoTechSet) {
      detectedTechs[tech] = (detectedTechs[tech] ?? 0) + 1;
    }

    const bugs = repo.openBugIssues?.totalCount ?? 0;
    const allOpen = repo.openIssues?.totalCount ?? 0;
    openBugs += bugs > 0 ? bugs : Math.min(allOpen, 12);
  }

  const pushIdle =
    latestPushMs > 0 ? Math.max(0, Math.floor((Date.now() - latestPushMs) / 86_400_000)) : calendarIdle;
  const idleDays = Math.min(calendarIdle, pushIdle);

  const publicCommits = data.contributionsCollection.totalCommitContributions ?? 0;
  const restricted = includePrivate ? data.contributionsCollection.restrictedContributionsCount ?? 0 : 0;
  const totalContrib = data.contributionsCollection.contributionCalendar.totalContributions ?? publicCommits + restricted;

  return {
    username: data.login,
    publicRepoCount: data.publicRepos?.totalCount ?? publicCountSeen,
    commits365: publicCommits + restricted,
    totalRepoCommits,
    totalContributions365: totalContrib,
    restrictedContributions: restricted,
    streakDays,
    idleDays,
    greenCI: Math.max(0, ciCounts.greenCI),
    failedCI: Math.max(0, ciCounts.failedCI),
    openBugs: Math.max(0, openBugs),
    closedIssues: Math.max(0, data.closedIssues?.totalCount ?? 0),
    mergedPRs: Math.max(0, data.mergedPRs?.totalCount ?? data.contributionsCollection.totalPullRequestContributions ?? 0),
    dailyCommits,
    languageBytes,
    detectedTechs,
    publicFeaturedRepos,
    privateMetricsEnabled: includePrivate,
    dataSource: 'graphql',
    fetchedAt: Date.now(),
  };
}

const TELEMETRY_GRAPHQL_QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    publicRepos: repositories(privacy: PUBLIC, ownerAffiliations: OWNER) { totalCount }
    closedIssues: issues(states: CLOSED) { totalCount }
    mergedPRs: pullRequests(states: MERGED) { totalCount }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            contributionCount
            date
          }
        }
      }
    }
    repositories(first: 30, ownerAffiliations: OWNER, orderBy: { field: PUSHED_AT, direction: DESC }) {
      totalCount
      nodes {
        name
        description
        isPrivate
        isFork
        stargazerCount
        pushedAt
        primaryLanguage { name }
        languages(first: 5, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name } }
        }
        repositoryTopics(first: 8) {
          nodes { topic { name } }
        }
        rootTree: object(expression: "HEAD:") {
          ... on Tree {
            entries { name }
          }
        }
        defaultBranchRef {
          target {
            ... on Commit {
              history {
                totalCount
              }
            }
          }
        }
        openBugIssues: issues(states: OPEN, labels: ["bug"]) { totalCount }
        openIssues: issues(states: OPEN) { totalCount }
      }
    }
  }
}`;

async function fetchActionRunCounts(
  owner: string,
  repoNames: string[],
  headers: Record<string, string>
): Promise<{ greenCI: number; failedCI: number }> {
  let greenCI = 0;
  let failedCI = 0;
  const targets = repoNames.slice(0, 6);

  const results = await Promise.allSettled(
    targets.map(async (repo) => {
      const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/runs?per_page=10`;
      const res = await fetch(url, { headers });
      if (!res.ok) return { green: 0, fail: 0 };
      const json = (await res.json()) as { workflow_runs?: Array<{ conclusion?: string | null }> };
      let green = 0;
      let fail = 0;
      for (const run of json.workflow_runs ?? []) {
        if (run.conclusion === 'success') green++;
        else if (run.conclusion === 'failure' || run.conclusion === 'timed_out') fail++;
      }
      return { green, fail };
    })
  );

  for (const r of results) {
    if (r.status === 'fulfilled') {
      greenCI += r.value.green;
      failedCI += r.value.fail;
    }
  }
  return { greenCI, failedCI };
}

export async function fetchGitHubTelemetry(
  username: string,
  token?: string,
  includePrivate = true
): Promise<GitHubTelemetry> {
  const cleanToken = token?.trim();

  if (cleanToken) {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${cleanToken}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': UA,
      'X-GitHub-Api-Version': '2022-11-28',
    };
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: TELEMETRY_GRAPHQL_QUERY, variables: { login: username } }),
    });

    if (res.ok) {
      const payload = (await res.json()) as { data?: { user?: RawGraphQLUser }; errors?: unknown[] };
      const user = payload.data?.user;
      if (user) {
        const candidateRepos = (user.repositories.nodes ?? [])
          .filter((r) => includePrivate || !r.isPrivate)
          .slice(0, 6)
          .map((r) => r.name);
        const ciCounts = await fetchActionRunCounts(username, candidateRepos, headers);
        return sanitizeGraphQLUser(user, includePrivate, ciCounts);
      }
    }
  }

  const restHeaders: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': UA,
  };

  try {
    const [userRes, reposRes, eventsRes] = await Promise.all([
      fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers: restHeaders }),
      fetch(`https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=pushed&per_page=30`, { headers: restHeaders }),
      fetch(`https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=30`, { headers: restHeaders }),
    ]);

    if (!userRes.ok && !reposRes.ok) {
      return buildFallbackTelemetry(username);
    }

    const userJson = userRes.ok ? ((await userRes.json()) as { public_repos?: number }) : {};
    const reposJson = reposRes.ok
      ? ((await reposRes.json()) as Array<{
          name: string;
          description: string | null;
          language: string | null;
          topics?: string[];
          stargazers_count: number;
          open_issues_count: number;
          pushed_at: string;
          private: boolean;
          fork: boolean;
        }>)
      : [];
    const eventsJson = eventsRes.ok
      ? ((await eventsRes.json()) as Array<{ type: string; created_at: string; payload?: { size?: number } }>)
      : [];

    const languageBytes: Record<string, number> = {};
    const detectedTechs: Record<string, number> = {};
    const publicFeaturedRepos: FeaturedPublicRepo[] = [];
    let openBugs = 0;
    let latestPushMs = 0;

    for (const r of reposJson) {
      if (r.private) continue;
      if (r.language) languageBytes[r.language] = (languageBytes[r.language] ?? 0) + 10_000;
      for (const topic of r.topics ?? []) {
        const mapped = TOPIC_TECH_MAP[topic.toLowerCase()];
        if (mapped) detectedTechs[mapped] = (detectedTechs[mapped] ?? 0) + 1;
      }
      openBugs += Math.min(r.open_issues_count ?? 0, 10);
      const ms = Date.parse(r.pushed_at ?? '');
      if (Number.isFinite(ms) && ms > latestPushMs) latestPushMs = ms;
      if (!r.fork && publicFeaturedRepos.length < 4) {
        publicFeaturedRepos.push({
          name: r.name.slice(0, 48),
          lang: r.language || 'Code',
          desc: (r.description || 'Public engineering repository').slice(0, 96),
          stars: r.stargazers_count ?? 0,
        });
      }
    }

    const dailyCommits = new Array<number>(90).fill(0);
    let recentCommitSum = 0;
    const now = Date.now();
    for (const ev of eventsJson) {
      if (ev.type === 'PushEvent') {
        const ageDays = Math.floor((now - Date.parse(ev.created_at)) / 86_400_000);
        const count = Math.max(1, ev.payload?.size ?? 1);
        recentCommitSum += count;
        if (ageDays >= 0 && ageDays < 90) {
          dailyCommits[89 - ageDays] += count;
        }
      }
    }

    const { streakDays, idleDays: evIdle } = computeStreakAndIdle(dailyCommits);
    const pushIdle =
      latestPushMs > 0 ? Math.max(0, Math.floor((now - latestPushMs) / 86_400_000)) : evIdle;

    return {
      username,
      publicRepoCount: userJson.public_repos ?? reposJson.filter((r) => !r.private).length,
      commits365: Math.max(recentCommitSum, reposJson.length * 4),
      totalRepoCommits: Math.max(recentCommitSum, reposJson.length * 4),
      totalContributions365: Math.max(recentCommitSum, reposJson.length * 4),
      restrictedContributions: 0,
      streakDays,
      idleDays: Math.min(evIdle, pushIdle),
      greenCI: 0,
      failedCI: 0,
      openBugs,
      closedIssues: 0,
      mergedPRs: 0,
      dailyCommits,
      languageBytes,
      detectedTechs,
      publicFeaturedRepos,
      privateMetricsEnabled: false,
      dataSource: 'rest-public',
      fetchedAt: now,
    };
  } catch {
    return buildFallbackTelemetry(username);
  }
}

export function buildFallbackTelemetry(username: string): GitHubTelemetry {
  return {
    username,
    publicRepoCount: 0,
    commits365: 0,
    totalRepoCommits: 0,
    totalContributions365: 0,
    restrictedContributions: 0,
    streakDays: 0,
    idleDays: 0,
    greenCI: 0,
    failedCI: 0,
    openBugs: 0,
    closedIssues: 0,
    mergedPRs: 0,
    dailyCommits: new Array<number>(90).fill(0),
    languageBytes: {},
    detectedTechs: {},
    publicFeaturedRepos: [],
    privateMetricsEnabled: false,
    dataSource: 'fallback',
    fetchedAt: Date.now(),
  };
}
