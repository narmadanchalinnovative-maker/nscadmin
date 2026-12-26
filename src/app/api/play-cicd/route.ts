import { NextRequest, NextResponse } from 'next/server';
import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import sodium from 'libsodium-wrappers';
import {
  resolveLiveCicdConfig,
  saveLiveCicdConfig,
  fetchRemoteMobileRepoSnapshot,
} from '@/lib/live-cicd-bridge';

const execFileAsync = promisify(execFile);

const MOBILE_ROOT =
  process.env.MOBILE_PROJECT_DIR ||
  '/home/adarsh-kumar/Documents/GitHub/narmadanchalsmartclassess';
const CONFIG_PATH = path.join(/* turbopackIgnore: true */ process.cwd(), '.play-cicd-config.json');
const DEFAULT_OWNER = 'Minzor';
const DEFAULT_REPO = 'narmadanchalsmartclassess';
const DEFAULT_BRANCH = 'main';
const WORKFLOW_FILE = 'playstore-cicd.yml';

const RICH_ENV = {
  ...process.env,
  PATH: `${process.env.PATH || ''}:/snap/bin:/usr/local/bin:/usr/bin:/bin`,
};

interface CicdConfig {
  githubToken?: string;
  owner: string;
  repo: string;
  branch: string;
}

function readCicdConfig(): CicdConfig {
  if (!fs.existsSync(CONFIG_PATH)) {
    return { owner: DEFAULT_OWNER, repo: DEFAULT_REPO, branch: DEFAULT_BRANCH };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    return {
      githubToken: parsed.githubToken ? String(parsed.githubToken) : undefined,
      owner: String(parsed.owner || DEFAULT_OWNER),
      repo: String(parsed.repo || DEFAULT_REPO),
      branch: String(parsed.branch || DEFAULT_BRANCH),
    };
  } catch {
    return { owner: DEFAULT_OWNER, repo: DEFAULT_REPO, branch: DEFAULT_BRANCH };
  }
}

function writeCicdConfig(cfg: CicdConfig) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), { mode: 0o600 });
}

function readPubspecMeta() {
  const pubspecPath = path.join(MOBILE_ROOT, 'pubspec.yaml');
  if (!fs.existsSync(pubspecPath)) {
    return { exists: false, versionName: '1.0.0', buildNumber: 74 };
  }
  const raw = fs.readFileSync(pubspecPath, 'utf8');
  const m = raw.match(/^version:\s*([^\s+#]+)\+(\d+)/m);
  return {
    exists: true,
    versionName: m ? m[1] : '1.0.0',
    buildNumber: m ? Number(m[2]) : 74,
  };
}

function readLocalSecretsStatus() {
  const keyPropsPath = path.join(MOBILE_ROOT, 'android/key.properties');
  const jksPath = path.join(MOBILE_ROOT, 'android/app/upload-keystore.jks');
  const playKeyPath = path.join(MOBILE_ROOT, 'android/play-store-key.json');
  const wfPath = path.join(MOBILE_ROOT, '.github/workflows', WORKFLOW_FILE);
  const catPath = path.join(MOBILE_ROOT, 'android/app/icon-catalogue.json');

  let playEmail = '';
  let playConfigured = false;
  if (fs.existsSync(playKeyPath)) {
    try {
      const p = JSON.parse(fs.readFileSync(playKeyPath, 'utf8'));
      if (p?.client_email && p?.private_key) {
        playConfigured = true;
        playEmail = String(p.client_email);
      }
    } catch {}
  }

  let catBuild = 0;
  let bundledIconsCount = 0;
  if (fs.existsSync(catPath)) {
    try {
      const c = JSON.parse(fs.readFileSync(catPath, 'utf8'));
      catBuild = Number(c.buildNumber || 0);
      bundledIconsCount = Array.isArray(c.bundledIcons) ? c.bundledIcons.length : 0;
    } catch {}
  }

  return {
    hasReleaseKeystore: fs.existsSync(keyPropsPath) && fs.existsSync(jksPath),
    playStoreConfigured: playConfigured,
    playClientEmail: playEmail,
    hasWorkflowFile: fs.existsSync(wfPath),
    catalogueBuildNumber: catBuild,
    bundledIconsCount,
  };
}

async function ghFetch(
  cfg: CicdConfig,
  endpoint: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; data: any }> {
  if (!cfg.githubToken) {
    return { ok: false, status: 401, data: { message: 'GitHub PAT not configured.' } };
  }
  const url = endpoint.startsWith('https://')
    ? endpoint
    : `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}${endpoint}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${cfg.githubToken}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {}),
    },
  });
  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  return { ok: res.ok, status: res.status, data };
}

async function encryptAndPutGitHubSecret(
  cfg: CicdConfig,
  pubKey: { key: string; key_id: string },
  secretName: string,
  secretValue: string
) {
  await sodium.ready;
  const binKey = sodium.from_base64(pubKey.key, sodium.base64_variants.ORIGINAL);
  const binSec = sodium.from_string(secretValue);
  const encBytes = sodium.crypto_box_seal(binSec, binKey);
  const encrypted_value = sodium.to_base64(encBytes, sodium.base64_variants.ORIGINAL);

  const putRes = await ghFetch(cfg, `/actions/secrets/${encodeURIComponent(secretName)}`, {
    method: 'PUT',
    body: JSON.stringify({ encrypted_value, key_id: pubKey.key_id }),
  });
  if (!putRes.ok) {
    throw new Error(`Failed setting GitHub secret "${secretName}": ${putRes.data?.message || putRes.status}`);
  }
}

async function syncAllSecretsToGitHub(cfg: CicdConfig, vpsAdminToken?: string) {
  const pubRes = await ghFetch(cfg, '/actions/secrets/public-key');
  if (!pubRes.ok || !pubRes.data?.key) {
    throw new Error(pubRes.data?.message || 'Unable to read GitHub Actions public key (check repo + workflow PAT scopes).');
  }
  const pubKey = { key: String(pubRes.data.key), key_id: String(pubRes.data.key_id) };

  const jksPath = path.join(MOBILE_ROOT, 'android/app/upload-keystore.jks');
  const keyPropsPath = path.join(MOBILE_ROOT, 'android/key.properties');
  const playKeyPath = path.join(MOBILE_ROOT, 'android/play-store-key.json');
  const envPath = path.join(MOBILE_ROOT, '.env');

  const synced: string[] = [];
  if (fs.existsSync(jksPath)) {
    const b64 = fs.readFileSync(jksPath).toString('base64');
    await encryptAndPutGitHubSecret(cfg, pubKey, 'ANDROID_KEYSTORE_BASE64', b64);
    synced.push('ANDROID_KEYSTORE_BASE64');
  }
  if (fs.existsSync(keyPropsPath)) {
    await encryptAndPutGitHubSecret(
      cfg,
      pubKey,
      'ANDROID_KEY_PROPERTIES',
      fs.readFileSync(keyPropsPath, 'utf8')
    );
    synced.push('ANDROID_KEY_PROPERTIES');
  }
  if (fs.existsSync(playKeyPath)) {
    await encryptAndPutGitHubSecret(
      cfg,
      pubKey,
      'PLAY_STORE_SERVICE_ACCOUNT_JSON',
      fs.readFileSync(playKeyPath, 'utf8')
    );
    synced.push('PLAY_STORE_SERVICE_ACCOUNT_JSON');
  }
  if (fs.existsSync(envPath)) {
    await encryptAndPutGitHubSecret(cfg, pubKey, 'FLUTTER_ENV_FILE', fs.readFileSync(envPath, 'utf8'));
    synced.push('FLUTTER_ENV_FILE');
  }
  if (vpsAdminToken && vpsAdminToken.trim()) {
    const rawTok = vpsAdminToken.replace(/^Bearer\s+/i, '').trim();
    if (rawTok) {
      await encryptAndPutGitHubSecret(cfg, pubKey, 'VPS_ADMIN_TOKEN', rawTok);
      synced.push('VPS_ADMIN_TOKEN');
    }
  }
  return synced;
}

async function fetchPlayTracksSafe() {
  const playKeyPath = path.join(MOBILE_ROOT, 'android/play-store-key.json');
  if (!fs.existsSync(playKeyPath)) return { tracks: [], error: 'Play Console JSON not uploaded yet.' };
  try {
    const { stdout } = await execFileAsync(
      'node',
      ['tools/upload_to_play_store.js', '--list-tracks'],
      { cwd: MOBILE_ROOT, timeout: 25000, env: RICH_ENV }
    );
    const parsed = JSON.parse(stdout);
    return { tracks: parsed.tracks || [], error: null };
  } catch (err: any) {
    return { tracks: [], error: err?.stderr || err?.message || 'Failed querying Play Console tracks.' };
  }
}

async function getMobileGitChanges(): Promise<string[]> {
  try {
    const { stdout } = await execFileAsync(
      'git',
      ['status', '--porcelain', '--', 'lib', 'android', 'assets', 'tools', '.github', 'pubspec.yaml'],
      { cwd: MOBILE_ROOT, timeout: 8000, env: RICH_ENV }
    );
    return stdout
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function pushSafeMobileChangesToGitHub(cfg: CicdConfig, commitMsg?: string) {
  const safePaths = [
    'lib',
    'assets',
    'tools',
    '.github/workflows/playstore-cicd.yml',
    'pubspec.yaml',
    'android/.gitignore',
    'android/app/build.gradle.kts',
    'android/app/icon-catalogue.json',
    'android/app/src',
  ].filter((p) => fs.existsSync(path.join(MOBILE_ROOT, p)));

  await execFileAsync('git', ['add', '--', ...safePaths], {
    cwd: MOBILE_ROOT,
    timeout: 15000,
    env: RICH_ENV,
  });

  const { stdout: staged } = await execFileAsync('git', ['diff', '--cached', '--name-only'], {
    cwd: MOBILE_ROOT,
    timeout: 8000,
    env: RICH_ENV,
  });

  const forbidden = staged
    .split('\n')
    .filter((f) => /key\.properties|\.jks$|\.keystore$|play-store-key\.json|\.env$/i.test(f));
  if (forbidden.length > 0) {
    await execFileAsync('git', ['reset', 'HEAD', '--', ...forbidden], {
      cwd: MOBILE_ROOT,
      env: RICH_ENV,
    });
    throw new Error(`Blocked secret files from staging: ${forbidden.join(', ')}`);
  }

  if (staged.trim()) {
    await execFileAsync(
      'git',
      ['commit', '-m', commitMsg || 'chore(release): update app & Play Store CI/CD pipeline'],
      { cwd: MOBILE_ROOT, timeout: 20000, env: RICH_ENV }
    );
  }

  const remoteTarget = cfg.githubToken
    ? `https://x-access-token:${cfg.githubToken}@github.com/${cfg.owner}/${cfg.repo}.git`
    : 'origin';

  const { stdout: pushOut, stderr: pushErr } = await execFileAsync(
    'git',
    ['push', remoteTarget, `HEAD:${cfg.branch}`],
    { cwd: MOBILE_ROOT, timeout: 45000, env: RICH_ENV }
  );
  return {
    committedFiles: staged.split('\n').filter(Boolean),
    output: `${pushOut}\n${pushErr}`.replace(cfg.githubToken || '___NONE___', '***').trim(),
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const includeTracks = searchParams.get('includeTracks') === '1';
  const includeLogs = searchParams.get('includeLogs') === '1';
  const jobsForRunId = searchParams.get('runId');
  const authHeader = req.headers.get('authorization') || '';

  const cfg = await resolveLiveCicdConfig(authHeader);
  let pubspec = readPubspecMeta();
  const localMeta = readLocalSecretsStatus();
  const pendingGitChanges = await getMobileGitChanges();

  let githubConnected = false;
  let githubError: string | null = null;
  let githubRepoInfo: any = null;
  let githubSecrets: string[] = [];
  let workflowRuns: any[] = [];
  let selectedRunJobs: any[] = [];
  let selectedRunLogs: { available: boolean; lines: string[]; note?: string } = {
    available: false,
    lines: [],
  };

  if (cfg.githubToken) {
    const [repoRes, secRes, runsRes] = await Promise.all([
      ghFetch(cfg, ''),
      ghFetch(cfg, '/actions/secrets'),
      ghFetch(cfg, `/actions/workflows/${WORKFLOW_FILE}/runs?per_page=10`),
    ]);
    if (repoRes.ok) {
      githubConnected = true;
      githubRepoInfo = {
        fullName: repoRes.data.full_name,
        defaultBranch: repoRes.data.default_branch,
        private: repoRes.data.private,
        htmlUrl: repoRes.data.html_url,
      };
    } else {
      githubError = String(repoRes.data?.message || `GitHub API HTTP ${repoRes.status}`);
    }
    if (secRes.ok && Array.isArray(secRes.data?.secrets)) {
      githubSecrets = secRes.data.secrets.map((s: any) => String(s.name));
    }
    if (runsRes.ok && Array.isArray(runsRes.data?.workflow_runs)) {
      workflowRuns = runsRes.data.workflow_runs.map((r: any) => ({
        id: r.id,
        runNumber: r.run_number,
        status: r.status,
        conclusion: r.conclusion,
        event: r.event,
        branch: r.head_branch,
        sha: String(r.head_sha || '').slice(0, 7),
        title: r.display_title || r.name,
        actor: r.actor?.login || 'system',
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        htmlUrl: r.html_url,
      }));
    }
    const activeRun = workflowRuns.find((r) => r.status === 'in_progress' || r.status === 'queued' || r.status === 'waiting');
    const targetRunId = jobsForRunId || activeRun?.id || workflowRuns[0]?.id;
    if (targetRunId) {
      const jobsRes = await ghFetch(cfg, `/actions/runs/${targetRunId}/jobs`);
      if (jobsRes.ok && Array.isArray(jobsRes.data?.jobs)) {
        selectedRunJobs = jobsRes.data.jobs.map((j: any) => {
          const steps = (j.steps || []).map((s: any) => ({
            number: s.number,
            name: s.name,
            status: s.status,
            conclusion: s.conclusion,
            startedAt: s.started_at,
            completedAt: s.completed_at,
          }));
          const total = steps.length || 1;
          const doneCount = steps.filter((s: any) => s.status === 'completed').length;
          const runningStep = steps.find((s: any) => s.status === 'in_progress');
          return {
            id: j.id,
            name: j.name,
            status: j.status,
            conclusion: j.conclusion,
            startedAt: j.started_at,
            completedAt: j.completed_at,
            progressPercent:
              j.status === 'completed'
                ? 100
                : Math.min(96, Math.round(((doneCount + (runningStep ? 0.5 : 0)) / total) * 100)),
            currentStepName: runningStep?.name || (j.status === 'completed' ? 'Completed' : 'Queued on GitHub Runner'),
            steps,
          };
        });

        if ((includeLogs || activeRun) && selectedRunJobs[0]?.id) {
          try {
            const logUrl = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/actions/jobs/${selectedRunJobs[0].id}/logs`;
            const logRes = await fetch(logUrl, {
              headers: {
                Accept: 'application/vnd.github+json',
                Authorization: `Bearer ${cfg.githubToken}`,
                'X-GitHub-Api-Version': '2022-11-28',
              },
              redirect: 'follow',
              cache: 'no-store',
            });
            if (logRes.ok) {
              const rawText = await logRes.text();
              const lines = rawText
                .split(/\r?\n/)
                .map((l) =>
                  l
                    .replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '')
                    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
                )
                .filter((l) => l.trim().length > 0)
                .slice(-220);
              selectedRunLogs = { available: true, lines };
            } else {
              selectedRunLogs = {
                available: false,
                lines: [],
                note:
                  logRes.status === 404
                    ? 'Live step status is updating in real time; GitHub uploads raw terminal log lines as each step completes.'
                    : `Logs status HTTP ${logRes.status}`,
              };
            }
          } catch {}
        }
      }
    }
  }

  let playTracksData: { tracks: any[]; error: string | null } = { tracks: [], error: null };
  if (includeTracks && localMeta.playStoreConfigured) {
    playTracksData = await fetchPlayTracksSafe();
  }

  let highestPlayVersionCode = 0;
  for (const t of playTracksData.tracks) {
    for (const rel of t.releases || []) {
      for (const vc of rel.versionCodes || []) {
        const n = Number(vc);
        if (Number.isFinite(n) && n > highestPlayVersionCode) highestPlayVersionCode = n;
      }
    }
  }

  if (!fs.existsSync(MOBILE_ROOT)) {
    const remote = await fetchRemoteMobileRepoSnapshot(cfg);
    if (remote.pubspec.exists) {
      pubspec = {
        exists: false,
        versionName: remote.pubspec.versionName,
        buildNumber: remote.pubspec.buildNumber,
      };
    }
    localMeta.hasWorkflowFile = remote.hasWorkflowFile;
    if (remote.catalogue) {
      localMeta.catalogueBuildNumber = Number(remote.catalogue.buildNumber || pubspec.buildNumber);
      localMeta.bundledIconsCount = Array.isArray(remote.catalogue.bundledIcons)
        ? remote.catalogue.bundledIcons.length
        : 0;
    }
  }
  if (!localMeta.hasReleaseKeystore) {
    localMeta.hasReleaseKeystore = Boolean(
      cfg.hasReleaseKeystore ||
        (githubSecrets.includes('ANDROID_KEYSTORE_BASE64') &&
          githubSecrets.includes('ANDROID_KEY_PROPERTIES'))
    );
  }
  if (!localMeta.playStoreConfigured) {
    localMeta.playStoreConfigured = Boolean(
      cfg.playStoreConfigured || githubSecrets.includes('PLAY_STORE_SERVICE_ACCOUNT_JSON')
    );
  }
  if (!localMeta.playClientEmail && localMeta.playStoreConfigured) {
    localMeta.playClientEmail = cfg.playClientEmail || 'Synced in GitHub Secrets';
  }

  const requiredSecrets = [
    'ANDROID_KEYSTORE_BASE64',
    'ANDROID_KEY_PROPERTIES',
    'PLAY_STORE_SERVICE_ACCOUNT_JSON',
  ];
  const missingSecrets = requiredSecrets.filter((s) => !githubSecrets.includes(s));

  // Preflight Doctor Checks + 1-Click Auto-Fix Actions
  const checks = [
    {
      id: 'github_pat',
      title: 'GitHub Actions Connection',
      status: githubConnected ? 'ok' : cfg.githubToken ? 'fail' : 'warn',
      detail: githubConnected
        ? `Connected to ${cfg.owner}/${cfg.repo} (${cfg.branch})`
        : 'Add a GitHub PAT (repo + workflow scopes) to trigger & monitor cloud builds.',
      autoFixId: null,
    },
    {
      id: 'github_secrets',
      title: 'GitHub Secrets (Keystore + Play Store Key)',
      status: !githubConnected
        ? 'warn'
        : missingSecrets.length === 0
          ? 'ok'
          : 'fail',
      detail: !githubConnected
        ? 'Connect GitHub PAT first to verify remote secrets.'
        : missingSecrets.length === 0
          ? 'All 3 signing & Play Store secrets are encrypted on GitHub.'
          : `Missing on GitHub: ${missingSecrets.join(', ')}`,
      autoFixId: githubConnected && missingSecrets.length > 0 ? 'sync_secrets' : null,
    },
    {
      id: 'keystore_local',
      title: 'Android Release Upload Keystore',
      status: localMeta.hasReleaseKeystore ? 'ok' : 'fail',
      detail: localMeta.hasReleaseKeystore
        ? 'android/key.properties and upload-keystore.jks verified.'
        : 'Missing release keystore or key.properties.',
      autoFixId: null,
    },
    {
      id: 'play_api',
      title: 'Google Play Developer API Access',
      status: localMeta.playStoreConfigured ? 'ok' : 'warn',
      detail: localMeta.playStoreConfigured
        ? `Linked Service Account: ${localMeta.playClientEmail}`
        : 'Upload Play Service Account JSON key.',
      autoFixId: null,
    },
    {
      id: 'version_code',
      title: 'Version Code Conflict Guard',
      status:
        highestPlayVersionCode > 0 && pubspec.buildNumber <= highestPlayVersionCode
          ? 'fail'
          : 'ok',
      detail:
        highestPlayVersionCode > 0 && pubspec.buildNumber <= highestPlayVersionCode
          ? `pubspec build (+${pubspec.buildNumber}) <= live Play Store (+${highestPlayVersionCode}). Play Store will reject!`
          : `Local pubspec v${pubspec.versionName}+${pubspec.buildNumber} is ready${
              highestPlayVersionCode > 0 ? ` (Play highest: +${highestPlayVersionCode})` : ''
            }.`,
      autoFixId:
        highestPlayVersionCode > 0 && pubspec.buildNumber <= highestPlayVersionCode
          ? 'bump_above_play'
          : null,
    },
    {
      id: 'icon_catalogue',
      title: 'Android Icon Catalogue Sync',
      status:
        localMeta.catalogueBuildNumber === pubspec.buildNumber && localMeta.bundledIconsCount > 0
          ? 'ok'
          : 'warn',
      detail:
        localMeta.catalogueBuildNumber === pubspec.buildNumber
          ? `${localMeta.bundledIconsCount} icons verified in android/app/icon-catalogue.json for build +${localMeta.catalogueBuildNumber}.`
          : `Catalogue build (+${localMeta.catalogueBuildNumber}) differs from pubspec (+${pubspec.buildNumber}).`,
      autoFixId: localMeta.catalogueBuildNumber !== pubspec.buildNumber ? 'sync_catalogue' : null,
    },
    {
      id: 'workflow_file',
      title: 'GitHub Play Store CI/CD Workflow',
      status: localMeta.hasWorkflowFile ? 'ok' : 'fail',
      detail: localMeta.hasWorkflowFile
        ? `.github/workflows/${WORKFLOW_FILE} is ready.`
        : `Missing .github/workflows/${WORKFLOW_FILE}.`,
      autoFixId: null,
    },
  ];

  const maskedToken = cfg.githubToken
    ? `${cfg.githubToken.slice(0, 6)}...${cfg.githubToken.slice(-4)}`
    : '';

  return NextResponse.json({
    success: true,
    config: {
      configured: Boolean(cfg.githubToken),
      bridgeAuthError: Boolean(cfg.bridgeAuthError),
      githubError,
      maskedToken,
      owner: cfg.owner,
      repo: cfg.repo,
      branch: cfg.branch,
      githubConnected,
      repoInfo: githubRepoInfo,
      githubSecrets,
    },
    app: {
      versionName: pubspec.versionName,
      buildNumber: pubspec.buildNumber,
      highestPlayVersionCode,
      pendingGitChanges,
      ...localMeta,
    },
    workflowRuns,
    selectedRunJobs,
    selectedRunLogs,
    playTracks: playTracksData.tracks,
    playTracksError: playTracksData.error,
    checks,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || '');
    const authHeader = req.headers.get('authorization') || '';
    const cfg = await resolveLiveCicdConfig(authHeader);

    if (action === 'save_github_config') {
      const nextCfg: CicdConfig = {
        githubToken: body?.githubToken ? String(body.githubToken).trim() : cfg.githubToken,
        owner: String(body?.owner || cfg.owner || DEFAULT_OWNER).trim(),
        repo: String(body?.repo || cfg.repo || DEFAULT_REPO).trim(),
        branch: String(body?.branch || cfg.branch || DEFAULT_BRANCH).trim(),
      };
      if (!nextCfg.githubToken) {
        return NextResponse.json({ success: false, message: 'GitHub Personal Access Token is required.' }, { status: 400 });
      }
      const check = await ghFetch(nextCfg, '');
      if (!check.ok) {
        return NextResponse.json(
          { success: false, message: `GitHub verification failed (${check.status}): ${check.data?.message || 'Check token & repo name.'}` },
          { status: 400 }
        );
      }
      await saveLiveCicdConfig({ ...cfg, ...nextCfg }, authHeader);
      return NextResponse.json({ success: true, fullName: check.data.full_name });
    }

    if (action === 'save_play_key') {
      const rawJson = String(body?.serviceAccountJson || '').trim();
      let parsed: any;
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        return NextResponse.json({ success: false, message: 'Invalid JSON.' }, { status: 400 });
      }
      if (parsed?.type !== 'service_account' || !parsed?.client_email || !parsed?.private_key) {
        return NextResponse.json(
          { success: false, message: 'Must be a valid Google Service Account JSON key.' },
          { status: 400 }
        );
      }
      if (fs.existsSync(path.join(MOBILE_ROOT, 'android'))) {
        fs.writeFileSync(
          path.join(MOBILE_ROOT, 'android/play-store-key.json'),
          JSON.stringify(parsed, null, 2),
          { mode: 0o600 }
        );
      }
      await saveLiveCicdConfig(
        { ...cfg, playClientEmail: parsed.client_email, playStoreConfigured: true },
        authHeader
      );
      return NextResponse.json({ success: true, clientEmail: parsed.client_email });
    }

    if (action === 'sync_github_secrets' || (action === 'auto_fix' && body?.fixId === 'sync_secrets')) {
      const synced = await syncAllSecretsToGitHub(cfg, authHeader);
      return NextResponse.json({
        success: true,
        synced,
        message: `Encrypted & synced ${synced.length} secret(s) to GitHub: ${synced.join(', ')}`,
      });
    }

    if (action === 'auto_fix') {
      const fixId = String(body?.fixId || '');
      if (fixId === 'sync_catalogue') {
        const { stdout } = await execFileAsync('node', ['tools/generate_android_icon_catalogue.js'], {
          cwd: MOBILE_ROOT,
          timeout: 15000,
          env: RICH_ENV,
        });
        return NextResponse.json({ success: true, message: stdout.trim() });
      }
      if (fixId === 'bump_above_play') {
        const pub = readPubspecMeta();
        const { tracks } = await fetchPlayTracksSafe();
        let maxPlay = 0;
        for (const t of tracks) {
          for (const r of t.releases || []) {
            for (const vc of r.versionCodes || []) {
              maxPlay = Math.max(maxPlay, Number(vc) || 0);
            }
          }
        }
        const nextBuild = Math.max(pub.buildNumber + 1, maxPlay + 1);
        const pubPath = path.join(MOBILE_ROOT, 'pubspec.yaml');
        fs.writeFileSync(
          pubPath,
          fs
            .readFileSync(pubPath, 'utf8')
            .replace(/^(version:\s*[^\s+#]+\+)(\d+)/m, (_, p) => `${p}${nextBuild}`),
          'utf8'
        );
        const dartPath = path.join(MOBILE_ROOT, 'lib/services/app_icon_service.dart');
        if (fs.existsSync(dartPath)) {
          fs.writeFileSync(
            dartPath,
            fs
              .readFileSync(dartPath, 'utf8')
              .replace(/this\.currentBuildNumber\s*=\s*\d+/, `this.currentBuildNumber = ${nextBuild}`),
            'utf8'
          );
        }
        await execFileAsync('node', ['tools/generate_android_icon_catalogue.js'], {
          cwd: MOBILE_ROOT,
          timeout: 15000,
          env: RICH_ENV,
        });
        return NextResponse.json({
          success: true,
          message: `Bumped build number to +${nextBuild} (above Play Store +${maxPlay}) & updated icon catalogue.`,
        });
      }
      return NextResponse.json({ success: false, message: `Unknown Auto-Fix id: ${fixId}` }, { status: 400 });
    }

    if (action === 'push_mobile_changes') {
      const pushed = await pushSafeMobileChangesToGitHub(cfg, body?.commitMessage);
      return NextResponse.json({
        success: true,
        ...pushed,
        message:
          pushed.committedFiles.length > 0
            ? `Committed & pushed ${pushed.committedFiles.length} mobile file(s) safely to ${cfg.branch}.`
            : `Pushed branch ${cfg.branch} cleanly to GitHub.`,
      });
    }

    if (action === 'trigger_cloud_build') {
      if (!cfg.githubToken) {
        return NextResponse.json({ success: false, message: 'Connect GitHub PAT in Credentials tab first.' }, { status: 400 });
      }
      if (body?.pushPendingFirst) {
        await pushSafeMobileChangesToGitHub(cfg, body?.commitMessage);
      }
      const dispatchRes = await ghFetch(
        cfg,
        `/actions/workflows/${WORKFLOW_FILE}/dispatches`,
        {
          method: 'POST',
          body: JSON.stringify({
            ref: cfg.branch,
            inputs: {
              track: String(body?.track || 'internal'),
              release_status: String(body?.releaseStatus || 'completed'),
              user_fraction: String(body?.userFraction || '1.0'),
              version_bump: String(body?.versionBump || 'none'),
              run_tests: body?.runTests !== false ? 'true' : 'false',
              sync_vps_icons: body?.syncVpsIcons !== false ? 'true' : 'false',
              release_notes_en: String(body?.releaseNotesEn || '').trim() || 'Performance improvements and updates.',
              release_notes_hi: String(body?.releaseNotesHi || '').trim() || 'बेहतर परफॉर्मेंस और नए अपडेट।',
            },
          }),
        }
      );
      if (!dispatchRes.ok) {
        return NextResponse.json(
          {
            success: false,
            message: `GitHub dispatch failed (${dispatchRes.status}): ${dispatchRes.data?.message || 'Push workflow file to GitHub main branch first.'}`,
          },
          { status: 400 }
        );
      }
      return NextResponse.json({
        success: true,
        message: `Triggered Cloud CI/CD on GitHub Actions (${body?.track || 'internal'}). Track progress below!`,
      });
    }

    if (action === 'rerun_workflow' || action === 'cancel_workflow') {
      const runId = String(body?.runId || '');
      const op = action === 'rerun_workflow' ? 'rerun' : 'cancel';
      const r = await ghFetch(cfg, `/actions/runs/${runId}/${op}`, { method: 'POST' });
      if (!r.ok) {
        return NextResponse.json({ success: false, message: r.data?.message || `Failed to ${op} run.` }, { status: 400 });
      }
      return NextResponse.json({ success: true, message: `Workflow run #${runId} ${op} triggered.` });
    }

    if (
      ['promote_track', 'set_rollout', 'halt_track', 'resume_track', 'update_notes'].includes(action)
    ) {
      const args: string[] = [];
      if (action === 'promote_track') {
        args.push('--promote', `${body.fromTrack}:${body.toTrack}`);
        if (body.status) args.push('--status', String(body.status));
        if (body.fraction) args.push('--fraction', String(body.fraction));
      } else if (action === 'set_rollout') {
        args.push('--set-rollout', `${body.track}:${body.fraction}:${body.status || 'inProgress'}`);
      } else if (action === 'halt_track') {
        args.push('--halt', String(body.track));
      } else if (action === 'resume_track') {
        args.push('--resume', `${body.track}:${body.fraction || '1.0'}`);
      } else if (action === 'update_notes') {
        args.push('--update-notes', String(body.track));
      }
      if (body.notesEn) args.push('--notes', String(body.notesEn));
      if (body.notesHi) args.push('--notes-hi', String(body.notesHi));

      const { stdout } = await execFileAsync('node', ['tools/upload_to_play_store.js', ...args], {
        cwd: MOBILE_ROOT,
        timeout: 30000,
        env: RICH_ENV,
      });
      return NextResponse.json({ success: true, result: stdout.trim() });
    }

    return NextResponse.json({ success: false, message: `Unknown action: ${action}` }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || 'Play CI/CD error.' }, { status: 500 });
  }
}
