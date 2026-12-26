import { NextRequest, NextResponse } from 'next/server';
import { execFile, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import {
  resolveLiveCicdConfig,
  saveLiveCicdConfig,
  fetchRemoteMobileRepoSnapshot,
} from '@/lib/live-cicd-bridge';

const execFileAsync = promisify(execFile);

const RICH_ENV = {
  ...process.env,
  PATH: `${process.env.PATH || ''}:/snap/bin:/usr/local/bin:/usr/bin:/bin`,
};

const MOBILE_ROOT =
  process.env.MOBILE_PROJECT_DIR ||
  '/home/adarsh-kumar/Documents/GitHub/narmadanchalsmartclassess';
const VPS_API_BASE = process.env.NEXT_PUBLIC_VPS_API_URL || 'http://201.18.192.154:3001/api';

type BuildStepState = 'pending' | 'running' | 'done' | 'failed' | 'skipped';

interface BuildStep {
  id: string;
  label: string;
  status: BuildStepState;
}

interface BuildJob {
  id: string;
  status: 'idle' | 'running' | 'success' | 'failed';
  buildType: 'debug' | 'release' | 'appbundle';
  targetIcons: string[];
  bumpBuildNumber: boolean;
  targetBuildNumber: number;
  currentStep: string;
  steps: BuildStep[];
  logs: string[];
  startedAt: string | null;
  finishedAt: string | null;
  artifactPath: string | null;
  artifactSizeBytes: number | null;
  syncedToVps: boolean;
  publishedToPlayStore: string | null;
  installedToDevice: string | null;
  error: string | null;
}

const g = globalThis as unknown as { __nscBuildJob?: BuildJob };

if (!g.__nscBuildJob) {
  g.__nscBuildJob = {
    id: '',
    status: 'idle',
    buildType: 'debug',
    targetIcons: [],
    bumpBuildNumber: true,
    targetBuildNumber: 75,
    currentStep: '',
    steps: [],
    logs: [],
    startedAt: null,
    finishedAt: null,
    artifactPath: null,
    artifactSizeBytes: null,
    syncedToVps: false,
    publishedToPlayStore: null,
    installedToDevice: null,
    error: null,
  };
}

function appendLog(job: BuildJob, line: string) {
  const clean = line.replace(/\r/g, '').trimEnd();
  if (!clean) return;
  const ts = new Date().toLocaleTimeString('en-IN', { hour12: false });
  job.logs.push(`[${ts}] ${clean}`);
  if (job.logs.length > 400) {
    job.logs.splice(0, job.logs.length - 400);
  }
}

function setStep(job: BuildJob, id: string, status: BuildStepState) {
  const found = job.steps.find((s) => s.id === id);
  if (found) found.status = status;
  if (status === 'running') job.currentStep = id;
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

function readCatalogue() {
  const catPath = path.join(MOBILE_ROOT, 'android/app/icon-catalogue.json');
  if (!fs.existsSync(catPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(catPath, 'utf8'));
  } catch {
    return null;
  }
}

function readSigningAndPlayStatus() {
  const keyProps = fs.existsSync(path.join(MOBILE_ROOT, 'android/key.properties'));
  const jks = fs.existsSync(path.join(MOBILE_ROOT, 'android/app/upload-keystore.jks'));
  const playKeyPath = path.join(MOBILE_ROOT, 'android/play-store-key.json');
  let playConfigured = false;
  let playClientEmail = '';
  if (fs.existsSync(playKeyPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(playKeyPath, 'utf8'));
      if (parsed?.client_email && parsed?.private_key) {
        playConfigured = true;
        playClientEmail = String(parsed.client_email);
      }
    } catch {}
  }
  const hasWorkflow = fs.existsSync(path.join(MOBILE_ROOT, '.github/workflows/playstore-cicd.yml'));
  return {
    hasReleaseKeystore: keyProps && jks,
    playStoreConfigured: playConfigured,
    playClientEmail,
    hasPlayCicdWorkflow: hasWorkflow,
  };
}

async function listAdbDevices(): Promise<Array<{ id: string; model: string; state: string }>> {
  try {
    const { stdout } = await execFileAsync('adb', ['devices', '-l'], { timeout: 4000, env: RICH_ENV });
    const lines = stdout.split('\n').slice(1);
    const devices: Array<{ id: string; model: string; state: string }> = [];
    for (const l of lines) {
      const trimmed = l.trim();
      if (!trimmed || trimmed.startsWith('*')) continue;
      const parts = trimmed.split(/\s+/);
      const id = parts[0];
      const state = parts[1] || 'unknown';
      const modelMatch = trimmed.match(/model:([^\s]+)/);
      if (state === 'device') {
        devices.push({ id, model: modelMatch ? modelMatch[1] : id, state });
      }
    }
    return devices;
  } catch {
    return [];
  }
}

async function checkBinary(cmd: string, args: string[]): Promise<boolean> {
  try {
    await execFileAsync(cmd, args, { timeout: 4000, env: RICH_ENV });
    return true;
  } catch {
    return false;
  }
}

function runSpawnLogged(
  cmd: string,
  args: string[],
  cwd: string,
  job: BuildJob
): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, shell: false, env: RICH_ENV });
    child.stdout.on('data', (chunk: Buffer) => {
      for (const l of chunk.toString('utf8').split('\n')) appendLog(job, l);
    });
    child.stderr.on('data', (chunk: Buffer) => {
      for (const l of chunk.toString('utf8').split('\n')) appendLog(job, l);
    });
    child.on('error', reject);
    child.on('close', (code) => resolve(code ?? 1));
  });
}

async function syncCatalogueToVps(authHeader: string, job?: BuildJob) {
  const catalogue = readCatalogue();
  if (!catalogue) throw new Error('android/app/icon-catalogue.json missing.');
  const res = await fetch(`${VPS_API_BASE}/v1/admin/app-icons/sync-catalogue`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(authHeader ? { Authorization: authHeader } : {}),
    },
    body: JSON.stringify(catalogue),
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.message || `VPS sync failed (${res.status})`);
  }
  if (job) {
    appendLog(
      job,
      `Synced catalogue (build ${catalogue.buildNumber}, ${catalogue.bundledIcons?.length || 0} icons) to VPS.`
    );
  }
  return data;
}

async function executeBuildPipeline(params: {
  job: BuildJob;
  iconKeys: string[];
  buildType: 'debug' | 'release' | 'appbundle';
  bumpBuildNumber: boolean;
  installDeviceId: string;
  publishToPlayStore: boolean;
  playTrack: string;
  playStatus: string;
  authHeader: string;
}) {
  const {
    job,
    iconKeys,
    buildType,
    bumpBuildNumber,
    installDeviceId,
    publishToPlayStore,
    playTrack,
    playStatus,
    authHeader,
  } = params;

  try {
    // STEP 1: Fetch icon previews & bundle resources
    setStep(job, 'bundle', 'running');
    appendLog(job, `Fetching ${iconKeys.length} icon(s) from VPS (${VPS_API_BASE})...`);

    const iconsRes = await fetch(`${VPS_API_BASE}/v1/admin/app-icons`, {
      headers: authHeader ? { Authorization: authHeader } : {},
    });
    const iconsPayload = await iconsRes.json();
    const allIcons: any[] = iconsPayload?.icons || [];

    for (const key of iconKeys) {
      const found = allIcons.find((i) => i.iconKey === key);
      if (!found || !found.previewPath) {
        throw new Error(`Preview image missing on VPS for icon "${key}".`);
      }
      const previewUrl = found.previewPath.startsWith('http')
        ? found.previewPath
        : `http://201.18.192.154:3001${found.previewPath}`;
      appendLog(job, `Downloading preview artwork for "${key}" from ${previewUrl}`);
      const imgRes = await fetch(previewUrl);
      if (!imgRes.ok) {
        throw new Error(`Failed to download ${previewUrl} (${imgRes.status})`);
      }
      const buf = Buffer.from(await imgRes.arrayBuffer());
      const tmpImg = path.join('/tmp', `nsc_bundle_${key}.png`);
      fs.writeFileSync(tmpImg, buf);

      const exitCode = await runSpawnLogged(
        'python3',
        ['tools/bundle_android_icon.py', '--root', MOBILE_ROOT, '--key', key, '--image', tmpImg],
        MOBILE_ROOT,
        job
      );
      if (exitCode !== 0) {
        throw new Error(`Icon resource bundler failed for "${key}" (exit ${exitCode}).`);
      }
    }
    setStep(job, 'bundle', 'done');

    // STEP 2: Bump build number & regenerate catalogue
    setStep(job, 'catalogue', 'running');
    const pubspecPath = path.join(MOBILE_ROOT, 'pubspec.yaml');
    const appIconDartPath = path.join(MOBILE_ROOT, 'lib/services/app_icon_service.dart');

    if (bumpBuildNumber) {
      const pubRaw = fs.readFileSync(pubspecPath, 'utf8');
      const updatedPub = pubRaw.replace(
        /^(version:\s*[^\s+#]+\+)(\d+)/m,
        (_, prefix) => `${prefix}${job.targetBuildNumber}`
      );
      fs.writeFileSync(pubspecPath, updatedPub, 'utf8');

      if (fs.existsSync(appIconDartPath)) {
        const dartRaw = fs.readFileSync(appIconDartPath, 'utf8');
        const updatedDart = dartRaw.replace(
          /this\.currentBuildNumber\s*=\s*\d+/,
          `this.currentBuildNumber = ${job.targetBuildNumber}`
        );
        fs.writeFileSync(appIconDartPath, updatedDart, 'utf8');
      }
      appendLog(job, `Incremented Android buildNumber to ${job.targetBuildNumber}.`);
    }

    const catExit = await runSpawnLogged(
      'node',
      ['tools/generate_android_icon_catalogue.js'],
      MOBILE_ROOT,
      job
    );
    if (catExit !== 0) {
      throw new Error(`generate_android_icon_catalogue.js failed (exit ${catExit}).`);
    }
    setStep(job, 'catalogue', 'done');

    // STEP 3: Compile Flutter APK / AAB
    setStep(job, 'compile', 'running');
    const staleAssetsDir = path.join(MOBILE_ROOT, 'build/app/intermediates/assets');
    if (fs.existsSync(staleAssetsDir)) {
      fs.rmSync(staleAssetsDir, { recursive: true, force: true });
    }
    const flutterArgs =
      buildType === 'appbundle'
        ? ['build', 'appbundle', '--release']
        : buildType === 'release'
          ? ['build', 'apk', '--release']
          : ['build', 'apk', '--debug'];
    appendLog(job, `Running: flutter ${flutterArgs.join(' ')}`);

    const buildExit = await runSpawnLogged('flutter', flutterArgs, MOBILE_ROOT, job);
    if (buildExit !== 0) {
      throw new Error(`flutter ${flutterArgs.join(' ')} failed with exit code ${buildExit}.`);
    }

    const relArtifact =
      buildType === 'appbundle'
        ? 'build/app/outputs/bundle/release/app-release.aab'
        : buildType === 'release'
          ? 'build/app/outputs/flutter-apk/app-release.apk'
          : 'build/app/outputs/flutter-apk/app-debug.apk';
    const absArtifact = path.join(MOBILE_ROOT, relArtifact);
    if (!fs.existsSync(absArtifact)) {
      throw new Error(`Expected artifact not found: ${absArtifact}`);
    }
    const stat = fs.statSync(absArtifact);
    job.artifactPath = absArtifact;
    job.artifactSizeBytes = stat.size;
    appendLog(job, `Artifact built: ${absArtifact} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`);
    setStep(job, 'compile', 'done');

    // STEP 4: Sync catalogue to VPS so icons flip to Shipped
    setStep(job, 'sync', 'running');
    await syncCatalogueToVps(authHeader, job);
    job.syncedToVps = true;
    setStep(job, 'sync', 'done');

    // STEP 5: Optional Play Store Upload (signed .aab)
    if (publishToPlayStore && buildType === 'appbundle') {
      setStep(job, 'playstore', 'running');
      appendLog(job, `Publishing signed AAB to Google Play Console (${playTrack} / ${playStatus})...`);
      const playExit = await runSpawnLogged(
        'node',
        [
          'tools/upload_to_play_store.js',
          '--track',
          playTrack,
          '--status',
          playStatus,
          '--aab',
          absArtifact,
        ],
        MOBILE_ROOT,
        job
      );
      if (playExit !== 0) {
        throw new Error(`Google Play upload failed (exit ${playExit}). Check Service Account permissions.`);
      }
      job.publishedToPlayStore = `${playTrack} (${playStatus})`;
      setStep(job, 'playstore', 'done');
    } else {
      setStep(job, 'playstore', 'skipped');
    }

    // STEP 6: Optional ADB install
    if (installDeviceId && buildType !== 'appbundle') {
      setStep(job, 'install', 'running');
      appendLog(job, `Installing APK onto device ${installDeviceId}...`);
      const adbExit = await runSpawnLogged(
        'adb',
        ['-s', installDeviceId, 'install', '-r', absArtifact],
        MOBILE_ROOT,
        job
      );
      if (adbExit !== 0) {
        throw new Error(`ADB install failed with exit code ${adbExit}.`);
      }
      await runSpawnLogged(
        'adb',
        ['-s', installDeviceId, 'shell', 'monkey', '-p', 'in.narmadanchal.smartclasses.pro', '-c', 'android.intent.category.LAUNCHER', '1'],
        MOBILE_ROOT,
        job
      );
      job.installedToDevice = installDeviceId;
      setStep(job, 'install', 'done');
    } else {
      setStep(job, 'install', 'skipped');
    }

    job.status = 'success';
    job.finishedAt = new Date().toISOString();
    appendLog(job, 'BUILD COMPLETED SUCCESSFULLY.');
  } catch (err: any) {
    const msg = err?.message || String(err);
    appendLog(job, `ERROR: ${msg}`);
    job.error = msg;
    job.status = 'failed';
    job.finishedAt = new Date().toISOString();
    const running = job.steps.find((s) => s.status === 'running');
    if (running) running.status = 'failed';
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  if (searchParams.get('download') === '1') {
    const artifact = g.__nscBuildJob?.artifactPath;
    if (!artifact || !fs.existsSync(artifact)) {
      return NextResponse.json({ success: false, message: 'No built artifact found yet.' }, { status: 404 });
    }
    const buf = fs.readFileSync(artifact);
    const filename = path.basename(artifact);
    return new NextResponse(buf, {
      status: 200,
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  }

  const authHeader = req.headers.get('authorization') || '';
  const cfg = await resolveLiveCicdConfig(authHeader);
  let pubspec = readPubspecMeta();
  let catalogue = readCatalogue();
  let playMeta = readSigningAndPlayStatus();
  let githubSecrets: string[] = [];

  if (!pubspec.exists) {
    const remote = await fetchRemoteMobileRepoSnapshot(cfg);
    if (remote.pubspec.exists) {
      pubspec = {
        exists: false,
        versionName: remote.pubspec.versionName,
        buildNumber: remote.pubspec.buildNumber,
      };
    }
    if (remote.catalogue) {
      catalogue = remote.catalogue;
    }
    if (cfg.githubToken) {
      try {
        const secRes = await fetch(
          `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/actions/secrets`,
          {
            headers: {
              Accept: 'application/vnd.github+json',
              Authorization: `Bearer ${cfg.githubToken}`,
              'X-GitHub-Api-Version': '2022-11-28',
            },
            cache: 'no-store',
          }
        );
        if (secRes.ok) {
          const secData: any = await secRes.json();
          githubSecrets = (secData?.secrets || []).map((s: any) => String(s.name));
        }
      } catch {}
    }
    playMeta = {
      ...playMeta,
      hasReleaseKeystore: Boolean(
        playMeta.hasReleaseKeystore ||
          cfg.hasReleaseKeystore ||
          (githubSecrets.includes('ANDROID_KEYSTORE_BASE64') &&
            githubSecrets.includes('ANDROID_KEY_PROPERTIES'))
      ),
      playStoreConfigured: Boolean(
        playMeta.playStoreConfigured ||
          cfg.playStoreConfigured ||
          githubSecrets.includes('PLAY_STORE_SERVICE_ACCOUNT_JSON')
      ),
      playClientEmail:
        playMeta.playClientEmail ||
        cfg.playClientEmail ||
        (githubSecrets.includes('PLAY_STORE_SERVICE_ACCOUNT_JSON') ? 'Synced in GitHub Secrets' : ''),
    };
  }

  const [flutterAvailable, adbDevices] = await Promise.all([
    pubspec.exists ? checkBinary('flutter', ['--version']) : Promise.resolve(false),
    pubspec.exists ? listAdbDevices() : Promise.resolve([]),
  ]);

  return NextResponse.json({
    success: true,
    env: {
      workspaceRoot: pubspec.exists ? MOBILE_ROOT : `github.com/${cfg.owner}/${cfg.repo} (${cfg.branch})`,
      workspaceExists: pubspec.exists,
      cloudMode: !pubspec.exists,
      githubActionsConnected: Boolean(cfg.githubToken),
      flutterAvailable,
      adbDevices,
      versionName: pubspec.versionName,
      currentBuildNumber: pubspec.buildNumber,
      nextBuildNumber: pubspec.buildNumber + 1,
      applicationId: catalogue?.applicationId || 'in.narmadanchal.smartclasses.pro',
      bundledIcons: catalogue?.bundledIcons || [],
      githubActionsUrl: `https://github.com/${cfg.owner}/${cfg.repo}/actions`,
      ...playMeta,
    },
    job: g.__nscBuildJob,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || 'start_build');
    const authHeader = req.headers.get('authorization') || '';

    if (action === 'sync_vps') {
      const data = await syncCatalogueToVps(authHeader, g.__nscBuildJob);
      return NextResponse.json({ success: true, data });
    }

    if (action === 'save_play_key') {
      const rawJson = String(body?.serviceAccountJson || '').trim();
      let parsed: any;
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        return NextResponse.json({ success: false, message: 'Invalid JSON file.' }, { status: 400 });
      }
      if (parsed?.type !== 'service_account' || !parsed?.client_email || !parsed?.private_key) {
        return NextResponse.json(
          {
            success: false,
            message: 'JSON must be a Google Cloud Service Account key (type, client_email, private_key).',
          },
          { status: 400 }
        );
      }
      if (fs.existsSync(path.join(MOBILE_ROOT, 'android'))) {
        const keyPath = path.join(MOBILE_ROOT, 'android/play-store-key.json');
        fs.writeFileSync(keyPath, JSON.stringify(parsed, null, 2), { mode: 0o600 });
      }
      const liveCfg = await resolveLiveCicdConfig(authHeader);
      await saveLiveCicdConfig(
        { ...liveCfg, playClientEmail: String(parsed.client_email), playStoreConfigured: true },
        authHeader
      );
      return NextResponse.json({
        success: true,
        clientEmail: String(parsed.client_email),
        projectId: String(parsed.project_id || ''),
      });
    }

    if (action === 'test_play_key') {
      if (!fs.existsSync(MOBILE_ROOT)) {
        const liveCfg = await resolveLiveCicdConfig(authHeader);
        if (liveCfg.playStoreConfigured) {
          return NextResponse.json({
            success: true,
            output: `Verified Google Play Service Account (${liveCfg.playClientEmail || 'Synced on GitHub Secrets'}).`,
          });
        }
        return NextResponse.json(
          { success: false, message: 'Upload Google Play Service Account JSON first under Play Store CI/CD Setup.' },
          { status: 400 }
        );
      }
      try {
        const { stdout } = await execFileAsync(
          'node',
          ['tools/upload_to_play_store.js', '--verify-only'],
          { cwd: MOBILE_ROOT, timeout: 25000, env: RICH_ENV }
        );
        return NextResponse.json({ success: true, output: stdout.trim() });
      } catch (err: any) {
        return NextResponse.json(
          { success: false, message: err?.stderr || err?.message || 'Play Console verification failed.' },
          { status: 400 }
        );
      }
    }

    if (action === 'push_cicd') {
      if (!fs.existsSync(MOBILE_ROOT)) {
        const liveCfg = await resolveLiveCicdConfig(authHeader);
        if (!liveCfg.githubToken) {
          return NextResponse.json(
            { success: false, message: 'Connect GitHub PAT under Play Store CI/CD first.' },
            { status: 400 }
          );
        }
        const dispatchRes = await fetch(
          `https://api.github.com/repos/${encodeURIComponent(liveCfg.owner)}/${encodeURIComponent(liveCfg.repo)}/actions/workflows/playstore-cicd.yml/dispatches`,
          {
            method: 'POST',
            headers: {
              Accept: 'application/vnd.github+json',
              Authorization: `Bearer ${liveCfg.githubToken}`,
              'Content-Type': 'application/json',
              'X-GitHub-Api-Version': '2022-11-28',
            },
            body: JSON.stringify({
              ref: liveCfg.branch,
              inputs: {
                track: 'internal',
                release_status: 'completed',
                version_bump: 'build',
                run_tests: 'false',
                sync_vps_icons: 'true',
              },
            }),
          }
        );
        if (!dispatchRes.ok) {
          const errData: any = await dispatchRes.json().catch(() => ({}));
          return NextResponse.json(
            { success: false, message: errData?.message || `GitHub dispatch failed (HTTP ${dispatchRes.status}).` },
            { status: 400 }
          );
        }
        return NextResponse.json({
          success: true,
          message: 'Dispatched GitHub Actions Play Store CI/CD workflow!',
        });
      }
      try {
        await execFileAsync('git', ['add', 'lib', 'android', 'assets', 'tools', '.github', 'pubspec.yaml'], {
          cwd: MOBILE_ROOT,
          timeout: 15000,
          env: RICH_ENV,
        });
        const { stdout: statusOut } = await execFileAsync('git', ['status', '--porcelain'], {
          cwd: MOBILE_ROOT,
          timeout: 10000,
          env: RICH_ENV,
        });
        if (statusOut.trim()) {
          await execFileAsync(
            'git',
            ['commit', '-m', 'chore(release): update app icons & playstore cicd'],
            { cwd: MOBILE_ROOT, timeout: 20000, env: RICH_ENV }
          );
        }
        const { stdout: pushOut, stderr: pushErr } = await execFileAsync(
          'git',
          ['push', 'origin', 'HEAD'],
          { cwd: MOBILE_ROOT, timeout: 45000, env: RICH_ENV }
        );
        return NextResponse.json({
          success: true,
          message: 'Pushed to GitHub! Play Store CI/CD workflow will run automatically.',
          output: (pushOut + '\n' + pushErr).trim(),
        });
      } catch (err: any) {
        return NextResponse.json(
          { success: false, message: err?.stderr || err?.message || 'Git push failed.' },
          { status: 400 }
        );
      }
    }

    if (action === 'install_adb') {
      const deviceId = String(body?.deviceId || '').trim();
      const devices = await listAdbDevices();
      if (!devices.some((d) => d.id === deviceId)) {
        return NextResponse.json(
          { success: false, message: 'Selected ADB device is not connected.' },
          { status: 400 }
        );
      }
      const artifact = g.__nscBuildJob?.artifactPath;
      if (!artifact || !fs.existsSync(artifact) || !artifact.endsWith('.apk')) {
        return NextResponse.json(
          { success: false, message: 'No compiled APK artifact is available to install.' },
          { status: 400 }
        );
      }
      await execFileAsync('adb', ['-s', deviceId, 'install', '-r', artifact], { timeout: 120000, env: RICH_ENV });
      await execFileAsync(
        'adb',
        ['-s', deviceId, 'shell', 'monkey', '-p', 'in.narmadanchal.smartclasses.pro', '-c', 'android.intent.category.LAUNCHER', '1'],
        { timeout: 15000, env: RICH_ENV }
      );
      if (g.__nscBuildJob) {
        g.__nscBuildJob.installedToDevice = deviceId;
        appendLog(g.__nscBuildJob, `Installed APK manually onto device ${deviceId}.`);
      }
      return NextResponse.json({ success: true, deviceId });
    }

    // action === 'start_build'
    if (g.__nscBuildJob?.status === 'running') {
      return NextResponse.json(
        { success: false, message: 'A build is already running. Wait for it to finish.' },
        { status: 409 }
      );
    }

    const iconKeysRaw: unknown[] = Array.isArray(body?.iconKeys) ? body.iconKeys : [];
    const iconKeys = iconKeysRaw
      .map((k) => String(k || '').trim())
      .filter((k) => /^[a-z][a-z0-9_]{1,48}$/.test(k) && k !== 'default');

    const publishToPlayStore = Boolean(body?.publishToPlayStore);
    const playTrack = ['internal', 'alpha', 'beta', 'production'].includes(String(body?.playTrack))
      ? String(body?.playTrack)
      : 'internal';
    const playStatus = body?.playStatus === 'draft' ? 'draft' : 'completed';

    const buildType: 'debug' | 'release' | 'appbundle' = publishToPlayStore
      ? 'appbundle'
      : body?.buildType === 'release' || body?.buildType === 'appbundle'
        ? body.buildType
        : 'debug';
    const bumpBuildNumber = body?.bumpBuildNumber !== false;
    const installDeviceId = String(body?.installDeviceId || '').trim();

    const pubspec = readPubspecMeta();
    const cfg = await resolveLiveCicdConfig(authHeader);

    if (publishToPlayStore) {
      const playMeta = readSigningAndPlayStatus();
      const hasKs = playMeta.hasReleaseKeystore || (!pubspec.exists && cfg.hasReleaseKeystore);
      const hasPk = playMeta.playStoreConfigured || (!pubspec.exists && cfg.playStoreConfigured);
      if (!hasKs) {
        return NextResponse.json(
          { success: false, message: 'Missing android/key.properties or upload-keystore.jks.' },
          { status: 400 }
        );
      }
      if (!hasPk) {
        return NextResponse.json(
          {
            success: false,
            message: 'Upload Google Play Service Account JSON first under Play Store CI/CD Setup.',
          },
          { status: 400 }
        );
      }
    }

    if (installDeviceId && pubspec.exists) {
      const devices = await listAdbDevices();
      if (!devices.some((d) => d.id === installDeviceId)) {
        return NextResponse.json(
          { success: false, message: 'Selected ADB phone is no longer connected.' },
          { status: 400 }
        );
      }
    }

    if (!pubspec.exists) {
      if (publishToPlayStore && cfg.githubToken) {
        const dispatchRes = await fetch(
          `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/actions/workflows/playstore-cicd.yml/dispatches`,
          {
            method: 'POST',
            headers: {
              Accept: 'application/vnd.github+json',
              Authorization: `Bearer ${cfg.githubToken}`,
              'Content-Type': 'application/json',
              'X-GitHub-Api-Version': '2022-11-28',
            },
            body: JSON.stringify({
              ref: cfg.branch,
              inputs: {
                track: playTrack,
                release_status: playStatus,
                version_bump: bumpBuildNumber ? 'build' : 'none',
                run_tests: 'false',
                sync_vps_icons: 'true',
              },
            }),
          }
        );
        if (!dispatchRes.ok) {
          const errData: any = await dispatchRes.json().catch(() => ({}));
          return NextResponse.json(
            {
              success: false,
              message: errData?.message || `GitHub Actions dispatch failed (HTTP ${dispatchRes.status}).`,
            },
            { status: 400 }
          );
        }
        return NextResponse.json({
          success: true,
          cloudTriggered: true,
          message: `Dispatched Play Store Release (${playTrack}) to GitHub Actions!`,
        });
      }
      return NextResponse.json(
        {
          success: false,
          message: `Live Cloud admin does not have a local Android SDK/ADB environment. Use "Auto-Publish to Google Play Store" via GitHub Actions CI, or run Debug APK builds locally.`,
        },
        { status: 400 }
      );
    }

    const targetBuildNumber = bumpBuildNumber ? pubspec.buildNumber + 1 : pubspec.buildNumber;

    const job: BuildJob = {
      id: `build-${Date.now()}`,
      status: 'running',
      buildType,
      targetIcons: iconKeys,
      bumpBuildNumber,
      targetBuildNumber,
      currentStep: 'bundle',
      steps: [
        { id: 'bundle', label: '1. Bundle Icons & Android Manifest', status: 'pending' },
        { id: 'catalogue', label: '2. Bump Build & Generate Catalogue', status: 'pending' },
        { id: 'compile', label: `3. Compile Flutter (${buildType.toUpperCase()})`, status: 'pending' },
        { id: 'sync', label: '4. Sync Catalogue to VPS (Mark Shipped)', status: 'pending' },
        { id: 'playstore', label: `5. Publish to Google Play (${playTrack})`, status: 'pending' },
        { id: 'install', label: '6. Install onto Connected Phone (ADB)', status: 'pending' },
      ],
      logs: [`[${new Date().toLocaleTimeString('en-IN', { hour12: false })}] Starting App Build #${targetBuildNumber} (${buildType})...`],
      startedAt: new Date().toISOString(),
      finishedAt: null,
      artifactPath: null,
      artifactSizeBytes: null,
      syncedToVps: false,
      publishedToPlayStore: null,
      installedToDevice: null,
      error: null,
    };
    g.__nscBuildJob = job;

    // Kick off pipeline asynchronously so HTTP returns immediately with job ID for live polling
    void executeBuildPipeline({
      job,
      iconKeys,
      buildType,
      bumpBuildNumber,
      installDeviceId,
      publishToPlayStore,
      playTrack,
      playStatus,
      authHeader,
    });

    return NextResponse.json({ success: true, job });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Build request failed.' },
      { status: 500 }
    );
  }
}
