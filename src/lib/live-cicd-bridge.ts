import fs from 'fs';
import path from 'path';

export interface LiveCicdConfig {
  githubToken?: string;
  owner: string;
  repo: string;
  branch: string;
  playClientEmail?: string;
  hasReleaseKeystore?: boolean;
  playStoreConfigured?: boolean;
  bridgeAuthError?: boolean;
}

export const DEFAULT_MOBILE_OWNER = 'Minzor';
export const DEFAULT_MOBILE_REPO = 'narmadanchalsmartclassess';
export const DEFAULT_MOBILE_BRANCH = 'main';
export const VPS_API_ORIGIN = process.env.NEXT_PUBLIC_VPS_API_URL || 'http://201.18.192.154:3001/api';

const LOCAL_CONFIG_PATH = path.join(/* turbopackIgnore: true */ process.cwd(), '.play-cicd-config.json');

export async function resolveLiveCicdConfig(authHeader?: string): Promise<LiveCicdConfig> {
  const base: LiveCicdConfig = {
    githubToken: process.env.GITHUB_TOKEN || undefined,
    owner: process.env.GITHUB_OWNER || DEFAULT_MOBILE_OWNER,
    repo: process.env.GITHUB_REPO || DEFAULT_MOBILE_REPO,
    branch: process.env.GITHUB_BRANCH || DEFAULT_MOBILE_BRANCH,
  };

  if (fs.existsSync(LOCAL_CONFIG_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_CONFIG_PATH, 'utf8'));
      base.githubToken = parsed.githubToken ? String(parsed.githubToken) : base.githubToken;
      base.owner = String(parsed.owner || base.owner);
      base.repo = String(parsed.repo || base.repo);
      base.branch = String(parsed.branch || base.branch);
      if (base.githubToken) return base;
    } catch {}
  }

  // Cloud / Vercel fallback: load securely stored GitHub PAT & signing meta from VPS backend (with retry)
  if (authHeader) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(`${VPS_API_ORIGIN}/admin/ui-studio/cicd-bridge`, {
          headers: { Authorization: authHeader },
          cache: 'no-store',
        });
        if (res.status === 401 || res.status === 403) {
          return { ...base, bridgeAuthError: true };
        }
        if (res.ok) {
          const d = await res.json();
          if (d?.success) {
            return {
              githubToken: d.githubToken ? String(d.githubToken) : base.githubToken,
              owner: String(d.owner || base.owner),
              repo: String(d.repo || base.repo),
              branch: String(d.branch || base.branch),
              playClientEmail: d.playClientEmail ? String(d.playClientEmail) : undefined,
              hasReleaseKeystore: Boolean(d.hasReleaseKeystore),
              playStoreConfigured: Boolean(d.playStoreConfigured),
              bridgeAuthError: false,
            };
          }
        }
      } catch {}
      if (attempt === 0) await new Promise((r) => setTimeout(r, 350));
    }
  } else {
    base.bridgeAuthError = !base.githubToken;
  }

  return base;
}

export async function saveLiveCicdConfig(cfg: LiveCicdConfig, authHeader?: string) {
  try {
    fs.writeFileSync(LOCAL_CONFIG_PATH, JSON.stringify(cfg, null, 2), { mode: 0o600 });
  } catch {
    // Vercel / read-only FS ignores local file write safely
  }

  if (authHeader) {
    try {
      await fetch(`${VPS_API_ORIGIN}/admin/ui-studio/cicd-bridge`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: authHeader,
        },
        body: JSON.stringify(cfg),
      });
    } catch {}
  }
}

export async function fetchGitHubFileUtf8(
  cfg: LiveCicdConfig,
  repoFilePath: string
): Promise<string | null> {
  try {
    const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(
      cfg.repo
    )}/contents/${repoFilePath}?ref=${encodeURIComponent(cfg.branch)}`;
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    };
    if (cfg.githubToken) {
      headers.Authorization = `Bearer ${cfg.githubToken}`;
    }
    const res = await fetch(url, { headers, cache: 'no-store' });
    if (!res.ok) return null;
    const data: any = await res.json();
    if (typeof data?.content === 'string') {
      return Buffer.from(data.content, 'base64').toString('utf8');
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchRemoteMobileRepoSnapshot(cfg: LiveCicdConfig) {
  const [pubRaw, catRaw, wfRaw] = await Promise.all([
    fetchGitHubFileUtf8(cfg, 'pubspec.yaml'),
    fetchGitHubFileUtf8(cfg, 'android/app/icon-catalogue.json'),
    fetchGitHubFileUtf8(cfg, '.github/workflows/playstore-cicd.yml'),
  ]);

  let versionName = '1.0.0';
  let buildNumber = 77;
  if (pubRaw) {
    const m = pubRaw.match(/^version:\s*([^\s+#]+)\+(\d+)/m);
    if (m) {
      versionName = m[1];
      buildNumber = Number(m[2]);
    }
  }

  let catalogue: any = null;
  if (catRaw) {
    try {
      catalogue = JSON.parse(catRaw);
    } catch {}
  }

  return {
    pubspec: {
      exists: Boolean(pubRaw),
      versionName,
      buildNumber,
    },
    catalogue,
    hasWorkflowFile: Boolean(wfRaw),
  };
}
