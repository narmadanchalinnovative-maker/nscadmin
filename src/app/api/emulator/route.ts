import { NextRequest, NextResponse } from 'next/server';
import { execFile, spawn } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import {
  resolveLiveCicdConfig,
  fetchRemoteMobileRepoSnapshot,
  VPS_API_ORIGIN,
} from '@/lib/live-cicd-bridge';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const execFileAsync = promisify(execFile);

const MOBILE_ROOT =
  process.env.NSC_MOBILE_APP_ROOT ||
  '/home/adarsh-kumar/Documents/GitHub/narmadanchalsmartclassess';
const ANDROID_SDK_ROOT =
  process.env.ANDROID_SDK_ROOT ||
  process.env.ANDROID_HOME ||
  path.join(process.env.HOME || '/home/adarsh-kumar', 'Android/Sdk');
const EMULATOR_BIN = path.join(ANDROID_SDK_ROOT, 'emulator', 'emulator');
const ANDROID_PACKAGE_ID = 'in.narmadanchal.smartclasses.pro';

const CONFIG_PATH = path.join(/* turbopackIgnore: true */ process.cwd(), '.play-cicd-config.json');
const DEFAULT_OWNER = 'Minzor';
const DEFAULT_REPO = 'narmadanchalsmartclassess';
const DEFAULT_BRANCH = 'main';
const WEB_WORKFLOW_FILE = 'emulator-web-preview.yml';

const LOCAL_BUILD_STATUS_FILE = '/tmp/nsc-emulator-build-status.json';
const LOCAL_BUILD_LOG_FILE = '/tmp/nsc-emulator-build.log';

const RICH_ENV = {
  ...process.env,
  ANDROID_HOME: ANDROID_SDK_ROOT,
  ANDROID_SDK_ROOT: ANDROID_SDK_ROOT,
  PATH: `${process.env.HOME || ''}/flutter/bin:/snap/flutter/current/bin:${ANDROID_SDK_ROOT}/platform-tools:${ANDROID_SDK_ROOT}/emulator:${process.env.PATH || ''}:/usr/local/bin:/usr/bin:/bin`,
};

interface GitHubCfg {
  githubToken?: string;
  owner: string;
  repo: string;
  branch: string;
}

interface LocalBuildStatus {
  active: boolean;
  mode?: 'web' | 'apk';
  status: 'idle' | 'running' | 'success' | 'failed';
  stage: string;
  stepIndex: number;
  totalSteps: number;
  percent: number;
  startedAt?: string;
  finishedAt?: string;
  error?: string;
  pid?: number;
  targetSerial?: string;
}

interface AndroidDeviceInfo {
  serial: string;
  state: string;
  model: string;
  isEmulator: boolean;
  screenSize?: { width: number; height: number };
}

function getEmulatorDir() {
  return path.resolve(/* turbopackIgnore: true */ process.cwd(), 'public', 'flutter-emulator');
}

function sanitizeLogLine(line: string): string {
  return line
    .replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/ghp_[A-Za-z0-9_]+/g, 'ghp_[REDACTED]')
    .replace(/github_pat_[A-Za-z0-9_]+/g, 'github_pat_[REDACTED]');
}

function readLocalBuildStatus(): LocalBuildStatus {
  if (!fs.existsSync(LOCAL_BUILD_STATUS_FILE)) {
    return {
      active: false,
      status: 'idle',
      stage: 'Ready (Sandbox — Play Store Disabled)',
      stepIndex: 0,
      totalSteps: 4,
      percent: 0,
    };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(LOCAL_BUILD_STATUS_FILE, 'utf8'));
    if (parsed.active && parsed.pid) {
      try {
        process.kill(Number(parsed.pid), 0);
      } catch {
        parsed.active = false;
        if (parsed.status === 'running') {
          parsed.status = 'failed';
          parsed.stage = 'Build process exited unexpectedly';
        }
      }
    }
    return parsed;
  } catch {
    return {
      active: false,
      status: 'idle',
      stage: 'Ready',
      stepIndex: 0,
      totalSteps: 4,
      percent: 0,
    };
  }
}

function writeLocalBuildStatus(next: LocalBuildStatus) {
  try {
    fs.writeFileSync(LOCAL_BUILD_STATUS_FILE, JSON.stringify(next, null, 2));
  } catch {}
}

function appendLocalBuildLog(text: string) {
  try {
    const lines = text
      .split(/\r?\n/)
      .map((l) => sanitizeLogLine(l))
      .filter((l) => l.trim().length > 0);
    if (lines.length === 0) return;
    const stamp = new Date().toISOString().slice(11, 19);
    fs.appendFileSync(
      LOCAL_BUILD_LOG_FILE,
      lines.map((l) => `[${stamp}] ${l}`).join('\n') + '\n'
    );
  } catch {}
}

function readLocalBuildLogTail(limit = 160): string[] {
  if (!fs.existsSync(LOCAL_BUILD_LOG_FILE)) return [];
  try {
    const raw = fs.readFileSync(LOCAL_BUILD_LOG_FILE, 'utf8');
    return raw.split('\n').filter(Boolean).slice(-limit);
  } catch {
    return [];
  }
}

function readGitHubCfg(): GitHubCfg {
  const envToken = process.env.GITHUB_TOKEN || undefined;
  if (!fs.existsSync(CONFIG_PATH)) {
    return { githubToken: envToken, owner: DEFAULT_OWNER, repo: DEFAULT_REPO, branch: DEFAULT_BRANCH };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    return {
      githubToken: parsed.githubToken ? String(parsed.githubToken) : envToken,
      owner: String(parsed.owner || DEFAULT_OWNER),
      repo: String(parsed.repo || DEFAULT_REPO),
      branch: String(parsed.branch || DEFAULT_BRANCH),
    };
  } catch {
    return { githubToken: envToken, owner: DEFAULT_OWNER, repo: DEFAULT_REPO, branch: DEFAULT_BRANCH };
  }
}

function readPubspecVersion() {
  const p = path.join(MOBILE_ROOT, 'pubspec.yaml');
  if (!fs.existsSync(p)) return { versionName: '1.0.0', buildNumber: 1 };
  const raw = fs.readFileSync(p, 'utf8');
  const m = raw.match(/^version:\s*([^\s+#]+)\+(\d+)/m);
  return {
    versionName: m?.[1] || '1.0.0',
    buildNumber: Number(m?.[2] || 1),
  };
}

async function listAdbDevicesAndAvds(): Promise<{
  devices: AndroidDeviceInfo[];
  avds: string[];
  hasAndroidEmulatorBin: boolean;
}> {
  const devices: AndroidDeviceInfo[] = [];
  let avds: string[] = [];
  const hasAndroidEmulatorBin = fs.existsSync(EMULATOR_BIN);

  try {
    const { stdout } = await execFileAsync('adb', ['devices', '-l'], {
      timeout: 5000,
      env: RICH_ENV,
    });
    for (const line of stdout.split('\n').slice(1)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const parts = trimmed.split(/\s+/);
      const serial = parts[0];
      const state = parts[1] || 'unknown';
      const modelMatch = trimmed.match(/model:([^\s]+)/);
      const model = modelMatch?.[1] || (serial.startsWith('emulator-') ? 'Android Emulator' : serial);
      devices.push({
        serial,
        state,
        model,
        isEmulator: serial.startsWith('emulator-'),
      });
    }
  } catch {}

  if (hasAndroidEmulatorBin) {
    try {
      const { stdout } = await execFileAsync(EMULATOR_BIN, ['-list-avds'], {
        timeout: 5000,
        env: RICH_ENV,
      });
      avds = stdout
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
    } catch {}
  }

  return { devices, avds, hasAndroidEmulatorBin };
}

async function ghFetch(cfg: GitHubCfg, endpoint: string, init?: RequestInit) {
  const url = endpoint.startsWith('https://')
    ? endpoint
    : `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}${endpoint}`;

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
  };
  if (cfg.githubToken) {
    headers.Authorization = `Bearer ${cfg.githubToken}`;
  }

  const res = await fetch(url, { ...init, headers: { ...headers, ...(init?.headers as any) }, cache: 'no-store' });
  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  return { ok: res.ok, status: res.status, data };
}

async function fetchGitHubJobLogs(cfg: GitHubCfg, jobId: number, limit = 180): Promise<{
  available: boolean;
  lines: string[];
  note?: string;
}> {
  if (!cfg.githubToken) {
    return { available: false, lines: [], note: 'Connect GitHub Token to view CI job logs.' };
  }
  try {
    const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/actions/jobs/${jobId}/logs`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${cfg.githubToken}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
      redirect: 'follow',
      cache: 'no-store',
    });
    if (!res.ok) {
      return {
        available: false,
        lines: [],
        note:
          res.status === 404
            ? 'Live step status is updating above; GitHub publishes raw terminal log text as steps finish.'
            : `GitHub logs returned HTTP ${res.status}`,
      };
    }
    const text = await res.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => sanitizeLogLine(l))
      .filter((l) => l.trim().length > 0)
      .slice(-limit);
    return { available: true, lines };
  } catch (err: any) {
    return { available: false, lines: [], note: err?.message || 'Unable to fetch job logs' };
  }
}

async function getLocalGitInfo() {
  if (!fs.existsSync(path.join(MOBILE_ROOT, '.git'))) {
    return { available: false, shortSha: null, fullSha: null, message: null, committedAt: null, branch: null };
  }
  try {
    const [{ stdout: shaOut }, { stdout: msgOut }, { stdout: brOut }] = await Promise.all([
      execFileAsync('git', ['rev-parse', 'HEAD'], { cwd: MOBILE_ROOT, timeout: 5000, env: RICH_ENV }),
      execFileAsync('git', ['log', '-1', '--format=%s|||%cI'], { cwd: MOBILE_ROOT, timeout: 5000, env: RICH_ENV }),
      execFileAsync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: MOBILE_ROOT, timeout: 5000, env: RICH_ENV }),
    ]);
    const fullSha = shaOut.trim();
    const [message, committedAt] = msgOut.trim().split('|||');
    return {
      available: true,
      shortSha: fullSha.slice(0, 7),
      fullSha,
      message: message || '',
      committedAt: committedAt || '',
      branch: brOut.trim(),
    };
  } catch {
    return { available: false, shortSha: null, fullSha: null, message: null, committedAt: null, branch: null };
  }
}

async function getLocalEmulatorMeta() {
  const dir = getEmulatorDir();
  const indexHtml = path.join(dir, 'index.html');
  const metaPath = path.join(dir, 'emulator-meta.json');
  let ready = fs.existsSync(indexHtml);
  let meta: any = null;
  if (fs.existsSync(metaPath)) {
    try {
      meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    } catch {}
  }
  if (!meta && ready) {
    try {
      const stat = fs.statSync(indexHtml);
      meta = {
        builtAt: stat.mtime.toISOString(),
        source: 'local-build',
      };
    } catch {}
  }
  if (!ready) {
    try {
      const vpsBase = VPS_API_ORIGIN.replace(/\/api\/?$/, '');
      const metaRes = await fetch(`${vpsBase}/flutter-emulator/emulator-meta.json`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(3500),
      });
      if (metaRes.ok) {
        meta = await metaRes.json();
        ready = true;
      }
    } catch {}
  }
  const apkDebugPath = path.join(MOBILE_ROOT, 'build/app/outputs/flutter-apk/app-debug.apk');
  let debugApkMeta: { exists: boolean; updatedAt?: string; sizeMb?: string } = { exists: false };
  if (fs.existsSync(apkDebugPath)) {
    try {
      const st = fs.statSync(apkDebugPath);
      debugApkMeta = {
        exists: true,
        updatedAt: st.mtime.toISOString(),
        sizeMb: (st.size / (1024 * 1024)).toFixed(1),
      };
    } catch {}
  }
  return {
    ready,
    url: '/flutter-emulator/index.html',
    meta,
    debugApkMeta,
  };
}

function runCommandStreaming(
  cmd: string,
  args: string[],
  onPid?: (pid: number | undefined) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: MOBILE_ROOT,
      env: RICH_ENV,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    if (onPid) onPid(child.pid);
    child.stdout?.on('data', (chunk) => appendLocalBuildLog(chunk.toString()));
    child.stderr?.on('data', (chunk) => appendLocalBuildLog(chunk.toString()));
    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(' ')} exited with code ${code}`));
    });
  });
}

async function startAsyncLocalWebBuild(
  cfg: GitHubCfg,
  pullFromGitHub: boolean,
  authHeader?: string
) {
  const startedAt = new Date().toISOString();
  try {
    fs.writeFileSync(LOCAL_BUILD_LOG_FILE, '');
  } catch {}

  writeLocalBuildStatus({
    active: true,
    mode: 'web',
    status: 'running',
    stage: 'Step 1/4: Connecting to GitHub & checking branch...',
    stepIndex: 1,
    totalSteps: 4,
    percent: 15,
    startedAt,
    pid: process.pid,
  });

  (async () => {
    let pullNote = 'Skipped Git pull';
    try {
      if (pullFromGitHub && fs.existsSync(path.join(MOBILE_ROOT, '.git'))) {
        appendLocalBuildLog(`[SANDBOX] Fetching origin/${cfg.branch} from github.com/${cfg.owner}/${cfg.repo}...`);
        try {
          await runCommandStreaming('git', ['fetch', 'origin', cfg.branch]);
          const { stdout: statusOut } = await execFileAsync('git', ['status', '--porcelain'], {
            cwd: MOBILE_ROOT,
            timeout: 8000,
            env: RICH_ENV,
          });
          if (!statusOut.trim()) {
            writeLocalBuildStatus({
              active: true,
              mode: 'web',
              status: 'running',
              stage: 'Step 2/4: Pulling latest UI code from GitHub...',
              stepIndex: 2,
              totalSteps: 4,
              percent: 30,
              startedAt,
              pid: process.pid,
            });
            await runCommandStreaming('git', ['pull', '--ff-only', 'origin', cfg.branch]);
            pullNote = `Synced origin/${cfg.branch}`;
          } else {
            pullNote = 'Workspace has local edits — built directly with local edits';
            appendLocalBuildLog(pullNote);
          }
        } catch (err: any) {
          pullNote = `Git fetch/pull warning: ${err?.message || 'skipped'}`;
          appendLocalBuildLog(pullNote);
        }
      }

      writeLocalBuildStatus({
        active: true,
        mode: 'web',
        status: 'running',
        stage: 'Step 3/4: Compiling UI Preview App (Play Store completely disabled)...',
        stepIndex: 3,
        totalSteps: 4,
        percent: 58,
        startedAt,
        pid: process.pid,
      });
      appendLocalBuildLog('Running: flutter build web --base-href /flutter-emulator/ --no-wasm-dry-run --release');

      await runCommandStreaming(
        'flutter',
        ['build', 'web', '--base-href', '/flutter-emulator/', '--no-wasm-dry-run', '--release'],
        (pid) => {
          writeLocalBuildStatus({
            active: true,
            mode: 'web',
            status: 'running',
            stage: 'Step 3/4: Compiling UI Preview App...',
            stepIndex: 3,
            totalSteps: 4,
            percent: 72,
            startedAt,
            pid: pid || process.pid,
          });
        }
      );

      writeLocalBuildStatus({
        active: true,
        mode: 'web',
        status: 'running',
        stage: 'Step 4/4: Updating live Browser Emulator...',
        stepIndex: 4,
        totalSteps: 4,
        percent: 92,
        startedAt,
        pid: process.pid,
      });

      const webBuildDir = path.join(MOBILE_ROOT, 'build', 'web');
      const destDir = getEmulatorDir();
      fs.rmSync(destDir, { recursive: true, force: true });
      fs.cpSync(webBuildDir, destDir, { recursive: true });

      const localGit = await getLocalGitInfo();
      const pubspec = readPubspecVersion();
      const bustTag = `${localGit.shortSha || 'HEAD'}-${Math.floor(Date.now() / 1000)}`;

      const bootPath = path.join(destDir, 'flutter_bootstrap.js');
      if (fs.existsSync(bootPath)) {
        const bootSrc = fs.readFileSync(bootPath, 'utf8');
        fs.writeFileSync(
          bootPath,
          bootSrc.replace(/"main\.dart\.js"/g, `"main.dart.js?v=${bustTag}"`),
          'utf8'
        );
      }

      fs.writeFileSync(
        path.join(destDir, 'flutter_service_worker.js'),
        `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      await self.registration.unregister();
    } catch (_) {}
  })());
});
`,
        'utf8'
      );

      fs.writeFileSync(
        path.join(destDir, 'emulator-meta.json'),
        JSON.stringify(
          {
            fullSha: localGit.fullSha,
            shortSha: localGit.shortSha,
            bustTag,
            message: localGit.message,
            branch: localGit.branch || cfg.branch,
            builtAt: new Date().toISOString(),
            source: 'local-flutter-web',
            pullNote,
            versionName: pubspec.versionName,
            buildNumber: pubspec.buildNumber,
          },
          null,
          2
        )
      );

      if (authHeader) {
        try {
          const tmpTar = `/tmp/nsc-emu-sync-${Date.now()}.tar.gz`;
          await execFileAsync('tar', ['-czf', tmpTar, '.'], { cwd: destDir, timeout: 30000 });
          const fd = new FormData();
          fd.append('bundle', new Blob([fs.readFileSync(tmpTar)]), 'flutter-emulator.tar.gz');
          const syncRes = await fetch(`${VPS_API_ORIGIN}/admin/ui-studio/emulator-bundle`, {
            method: 'POST',
            headers: { Authorization: authHeader },
            body: fd,
          });
          fs.rmSync(tmpTar, { force: true });
          appendLocalBuildLog(
            syncRes.ok
              ? 'Synced updated Browser Emulator bundle directly to Live VPS.'
              : `VPS emulator sync skipped (HTTP ${syncRes.status}).`
          );
        } catch (syncErr: any) {
          appendLocalBuildLog(`VPS emulator sync note: ${syncErr?.message || 'skipped'}`);
        }
      }

      appendLocalBuildLog(`✓ Browser Emulator ready (${localGit.shortSha || 'HEAD'}). Play Store untouched.`);
      writeLocalBuildStatus({
        active: false,
        mode: 'web',
        status: 'success',
        stage: `Browser Emulator Ready (${localGit.shortSha || 'HEAD'})`,
        stepIndex: 4,
        totalSteps: 4,
        percent: 100,
        startedAt,
        finishedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      const msg = err?.message || 'Build failed';
      appendLocalBuildLog(`ERROR: ${msg}`);
      writeLocalBuildStatus({
        active: false,
        mode: 'web',
        status: 'failed',
        stage: 'Build Failed',
        stepIndex: 3,
        totalSteps: 4,
        percent: 100,
        startedAt,
        finishedAt: new Date().toISOString(),
        error: msg,
      });
    }
  })();
}

async function ensureAndroidDeviceOrBootAvd(preferredSerial?: string, avdName?: string): Promise<string> {
  const { devices, avds, hasAndroidEmulatorBin } = await listAdbDevicesAndAvds();
  const readyDevices = devices.filter((d) => d.state === 'device');

  if (preferredSerial) {
    const match = readyDevices.find((d) => d.serial === preferredSerial);
    if (match) return match.serial;
  }

  // Prefer an already-running AVD emulator if present, else connected device
  const runningEmu = readyDevices.find((d) => d.isEmulator);
  if (runningEmu && !avdName) return runningEmu.serial;
  if (readyDevices[0] && (!avdName || avdName === 'auto')) return readyDevices[0].serial;

  const targetAvd = avdName && avds.includes(avdName) ? avdName : avds[0];
  if (!hasAndroidEmulatorBin || !targetAvd) {
    throw new Error(
      'No Android Emulator (AVD) or USB/Wi-Fi ADB device found. Connect an Android device or create an AVD in Android Studio.'
    );
  }

  appendLocalBuildLog(`[AVD] Booting Android Emulator "${targetAvd}" headless/windowed (no Play Store upload)...`);
  const avdProc = spawn(
    EMULATOR_BIN,
    ['-avd', targetAvd, '-no-audio', '-no-boot-anim', '-no-snapshot-save'],
    {
      env: RICH_ENV,
      detached: true,
      stdio: 'ignore',
    }
  );
  avdProc.unref();

  // Wait up to 90s for emulator-55xx to appear & complete boot
  for (let i = 0; i < 45; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const now = await listAdbDevicesAndAvds();
    const emu = now.devices.find((d) => d.isEmulator && d.state === 'device');
    if (emu) {
      try {
        const { stdout } = await execFileAsync(
          'adb',
          ['-s', emu.serial, 'shell', 'getprop', 'sys.boot_completed'],
          { timeout: 4000, env: RICH_ENV }
        );
        if (stdout.trim() === '1') {
          appendLocalBuildLog(`[AVD] Android Emulator ${emu.serial} booted cleanly!`);
          return emu.serial;
        }
      } catch {}
    }
  }
  throw new Error('Timed out waiting for Android Emulator to boot.');
}

async function startAsyncLocalApkSandboxBuild(opts: {
  targetSerial?: string;
  avdName?: string;
}) {
  const startedAt = new Date().toISOString();
  try {
    fs.writeFileSync(LOCAL_BUILD_LOG_FILE, '');
  } catch {}

  writeLocalBuildStatus({
    active: true,
    mode: 'apk',
    status: 'running',
    stage: 'Step 1/4: Preparing Real Android Sandbox (Play Store Disabled)...',
    stepIndex: 1,
    totalSteps: 4,
    percent: 12,
    startedAt,
    pid: process.pid,
    targetSerial: opts.targetSerial,
  });

  (async () => {
    try {
      appendLocalBuildLog('🛡️ SANDBOX MODE: Building DEBUG APK only for UI preview. Google Play Store will NEVER be touched.');
      const serial = await ensureAndroidDeviceOrBootAvd(opts.targetSerial, opts.avdName);
      appendLocalBuildLog(`✓ Target Android device ready: ${serial}`);

      writeLocalBuildStatus({
        active: true,
        mode: 'apk',
        status: 'running',
        stage: `Step 2/4: Compiling Debug APK for ${serial} (No Play Store)...`,
        stepIndex: 2,
        totalSteps: 4,
        percent: 38,
        startedAt,
        pid: process.pid,
        targetSerial: serial,
      });

      appendLocalBuildLog('Running: flutter build apk --debug (debug sandbox build only)');
      await runCommandStreaming('flutter', ['build', 'apk', '--debug'], (pid) => {
        writeLocalBuildStatus({
          active: true,
          mode: 'apk',
          status: 'running',
          stage: `Step 2/4: Compiling Debug APK for ${serial}...`,
          stepIndex: 2,
          totalSteps: 4,
          percent: 68,
          startedAt,
          pid: pid || process.pid,
          targetSerial: serial,
        });
      });

      const apkPath = path.join(MOBILE_ROOT, 'build/app/outputs/flutter-apk/app-debug.apk');
      if (!fs.existsSync(apkPath)) {
        throw new Error('app-debug.apk was not generated.');
      }

      writeLocalBuildStatus({
        active: true,
        mode: 'apk',
        status: 'running',
        stage: `Step 3/4: Installing Sandbox APK onto ${serial}...`,
        stepIndex: 3,
        totalSteps: 4,
        percent: 85,
        startedAt,
        pid: process.pid,
        targetSerial: serial,
      });
      appendLocalBuildLog(`Running: adb -s ${serial} install -r app-debug.apk`);
      await runCommandStreaming('adb', ['-s', serial, 'install', '-r', apkPath]);

      writeLocalBuildStatus({
        active: true,
        mode: 'apk',
        status: 'running',
        stage: `Step 4/4: Launching App on ${serial}...`,
        stepIndex: 4,
        totalSteps: 4,
        percent: 95,
        startedAt,
        pid: process.pid,
        targetSerial: serial,
      });
      await runCommandStreaming('adb', [
        '-s',
        serial,
        'shell',
        'monkey',
        '-p',
        ANDROID_PACKAGE_ID,
        '-c',
        'android.intent.category.LAUNCHER',
        '1',
      ]);

      appendLocalBuildLog(`✓ Sandbox APK running live on ${serial}! Play Store untouched.`);
      writeLocalBuildStatus({
        active: false,
        mode: 'apk',
        status: 'success',
        stage: `Sandbox APK Running on ${serial}`,
        stepIndex: 4,
        totalSteps: 4,
        percent: 100,
        startedAt,
        finishedAt: new Date().toISOString(),
        targetSerial: serial,
      });
    } catch (err: any) {
      const msg = err?.message || 'Sandbox APK run failed';
      appendLocalBuildLog(`ERROR: ${msg}`);
      writeLocalBuildStatus({
        active: false,
        mode: 'apk',
        status: 'failed',
        stage: 'APK Sandbox Run Failed',
        stepIndex: 2,
        totalSteps: 4,
        percent: 100,
        startedAt,
        finishedAt: new Date().toISOString(),
        error: msg,
      });
    }
  })();
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  // Fast live Android screenshot frame endpoint for Real APK Emulator mode
  if (searchParams.get('screen') === '1') {
    const requestedSerial = searchParams.get('serial');
    const { devices } = await listAdbDevicesAndAvds();
    const target =
      (requestedSerial ? devices.find((d) => d.serial === requestedSerial && d.state === 'device') : null) ||
      devices.find((d) => d.state === 'device');
    if (!target) {
      return NextResponse.json({ ok: false, error: 'No online Android emulator/device found.' }, { status: 404 });
    }
    try {
      const buf: Buffer = await new Promise((resolve, reject) => {
        const proc = spawn('adb', ['-s', target.serial, 'exec-out', 'screencap', '-p'], {
          env: RICH_ENV,
        });
        const chunks: Buffer[] = [];
        proc.stdout.on('data', (c) => chunks.push(c));
        proc.on('error', reject);
        proc.on('close', (code) => {
          if (code === 0 && chunks.length > 0) resolve(Buffer.concat(chunks));
          else reject(new Error(`screencap exited ${code}`));
        });
      });
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          'Content-Type': 'image/png',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      });
    } catch (err: any) {
      return NextResponse.json({ ok: false, error: err?.message || 'Screencap failed' }, { status: 500 });
    }
  }

  const requestedRunId = searchParams.get('runId');
  const includeLogs = searchParams.get('includeLogs') === '1';

  const cfg = await resolveLiveCicdConfig(req.headers.get('authorization') || '');
  let pubspec = readPubspecVersion();
  if (!fs.existsSync(MOBILE_ROOT)) {
    const remote = await fetchRemoteMobileRepoSnapshot(cfg);
    pubspec = {
      versionName: remote.pubspec.versionName,
      buildNumber: remote.pubspec.buildNumber,
    };
  }
  const [localGit, androidEnv, emulator] = await Promise.all([
    getLocalGitInfo(),
    listAdbDevicesAndAvds(),
    getLocalEmulatorMeta(),
  ]);
  const localBuild = {
    ...readLocalBuildStatus(),
    logLines: readLocalBuildLogTail(160),
  };

  let githubConnected = false;
  let latestCommit: any = null;
  let workflowRuns: any[] = [];
  let selectedRun: any = null;
  let selectedRunJobs: any[] = [];
  let selectedRunLogs: { available: boolean; lines: string[]; note?: string } = {
    available: false,
    lines: [],
  };
  let webPreviewArtifacts: any[] = [];
  let repoHtmlUrl = `https://github.com/${cfg.owner}/${cfg.repo}`;

  try {
    const [repoRes, commitRes, runsRes] = await Promise.all([
      ghFetch(cfg, ''),
      ghFetch(cfg, `/commits/${encodeURIComponent(cfg.branch)}`),
      ghFetch(cfg, '/actions/runs?per_page=10'),
    ]);

    if (repoRes.ok) {
      githubConnected = true;
      repoHtmlUrl = repoRes.data.html_url || repoHtmlUrl;
    }

    if (commitRes.ok && commitRes.data?.sha) {
      latestCommit = {
        fullSha: String(commitRes.data.sha),
        shortSha: String(commitRes.data.sha).slice(0, 7),
        message: String(commitRes.data.commit?.message || '').split('\n')[0],
        author: String(commitRes.data.commit?.author?.name || commitRes.data.author?.login || 'GitHub'),
        date: commitRes.data.commit?.author?.date || null,
        htmlUrl: commitRes.data.html_url || `${repoHtmlUrl}/commits/${cfg.branch}`,
      };
    }

    if (runsRes.ok && Array.isArray(runsRes.data?.workflow_runs)) {
      // Strictly filter OUT Play Store production release runs in UI Studio Sandbox unless needed — show only UI Preview & APK CI runs!
      workflowRuns = runsRes.data.workflow_runs
        .filter((r: any) => {
          const p = String(r.path || '').toLowerCase();
          return !p.includes('playstore-cicd.yml');
        })
        .map((r: any) => {
          const lowerName = `${r.name || ''} ${r.path || ''}`.toLowerCase();
          const kind = lowerName.includes('apk')
            ? 'apk'
            : lowerName.includes('emulator') || lowerName.includes('web')
            ? 'web_preview'
            : 'ci';
          return {
            id: r.id,
            kind,
            name: r.name,
            path: r.path,
            runNumber: r.run_number,
            status: r.status,
            conclusion: r.conclusion,
            event: r.event,
            branch: r.head_branch,
            shortSha: String(r.head_sha || '').slice(0, 7),
            fullSha: String(r.head_sha || ''),
            title: r.display_title || r.name,
            actor: r.actor?.login || 'system',
            createdAt: r.created_at,
            updatedAt: r.updated_at,
            htmlUrl: r.html_url,
          };
        });

      const activeRun = workflowRuns.find(
        (r) => r.status === 'in_progress' || r.status === 'queued' || r.status === 'waiting'
      );
      selectedRun =
        (requestedRunId ? workflowRuns.find((r) => String(r.id) === requestedRunId) : null) ||
        activeRun ||
        workflowRuns[0] ||
        null;

      if (selectedRun) {
        const jobsRes = await ghFetch(cfg, `/actions/runs/${selectedRun.id}/jobs`);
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
            const totalSteps = steps.length || 1;
            const completedSteps = steps.filter((s: any) => s.status === 'completed').length;
            const currentStep = steps.find((s: any) => s.status === 'in_progress') || null;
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
                  : Math.min(96, Math.round(((completedSteps + (currentStep ? 0.5 : 0)) / totalSteps) * 100)),
              currentStepName: currentStep?.name || (j.status === 'completed' ? 'Finished' : 'Queued on GitHub runner'),
              steps,
            };
          });

          if ((includeLogs || activeRun) && selectedRunJobs[0]?.id) {
            selectedRunLogs = await fetchGitHubJobLogs(cfg, selectedRunJobs[0].id, 200);
          }
        }
      }

      const webRun = workflowRuns.find(
        (r) =>
          (String(r.path || '').includes(WEB_WORKFLOW_FILE) ||
            String(r.name || '').toLowerCase().includes('emulator')) &&
          r.conclusion === 'success'
      );
      if (webRun && cfg.githubToken) {
        const artRes = await ghFetch(cfg, `/actions/runs/${webRun.id}/artifacts`);
        if (artRes.ok && Array.isArray(artRes.data?.artifacts)) {
          webPreviewArtifacts = artRes.data.artifacts.map((a: any) => ({
            id: a.id,
            name: a.name,
            sizeInBytes: a.size_in_bytes,
            runId: webRun.id,
            shortSha: webRun.shortSha,
            createdAt: a.created_at,
            expired: Boolean(a.expired),
          }));
        }
      }
    }
  } catch {
    // non-fatal network degradation
  }

  const emulatorSha = emulator.meta?.shortSha || null;
  const githubSha = latestCommit?.shortSha || null;
  const isOutdatedFromGitHub = Boolean(githubSha && emulatorSha && githubSha !== emulatorSha);

  return NextResponse.json({
    ok: true,
    sandboxOnly: true,
    playStoreBlocked: true,
    repo: `${cfg.owner}/${cfg.repo}`,
    branch: cfg.branch,
    repoHtmlUrl,
    githubTokenConfigured: Boolean(cfg.githubToken),
    githubConnected,
    pubspec,
    localGit,
    latestCommit,
    androidEnv,
    workflowRuns,
    selectedRun,
    selectedRunJobs,
    selectedRunLogs,
    localBuild,
    webPreviewArtifacts,
    emulator,
    syncState: !emulator.ready
      ? 'not_built'
      : isOutdatedFromGitHub
      ? 'behind_github'
      : 'synced',
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '');
    const cfg = await resolveLiveCicdConfig(req.headers.get('authorization') || '');

    // Explicit hard block: Play Store actions must NEVER run from Emulator API
    if (action.toLowerCase().includes('play')) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Blocked by UI Studio Sandbox Firewall: Play Store uploads/actions are disabled here.',
        },
        { status: 403 }
      );
    }

    if (action === 'run_apk_emulator') {
      if (!fs.existsSync(MOBILE_ROOT)) {
        return NextResponse.json(
          {
            ok: false,
            error:
              'Real Debug APK + ADB phone streaming requires a local PC workspace & connected USB/AVD device. Use the interactive Browser App mode on Live Vercel!',
          },
          { status: 400 }
        );
      }
      const current = readLocalBuildStatus();
      if (current.active) {
        return NextResponse.json({
          ok: true,
          alreadyRunning: true,
          message: 'A sandbox build is already running — watching live logs.',
        });
      }
      await startAsyncLocalApkSandboxBuild({
        targetSerial: body.targetSerial ? String(body.targetSerial) : undefined,
        avdName: body.avdName ? String(body.avdName) : undefined,
      });
      return NextResponse.json({
        ok: true,
        started: true,
        message: 'Debug Sandbox APK build started (Play Store completely disabled). Streaming live logs...',
      });
    }

    if (action === 'launch_apk_only') {
      const { devices } = await listAdbDevicesAndAvds();
      const target =
        (body.targetSerial ? devices.find((d) => d.serial === body.targetSerial && d.state === 'device') : null) ||
        devices.find((d) => d.state === 'device');
      if (!target) {
        return NextResponse.json({ ok: false, error: 'No online Android device/emulator.' }, { status: 404 });
      }
      await execFileAsync(
        'adb',
        ['-s', target.serial, 'shell', 'monkey', '-p', ANDROID_PACKAGE_ID, '-c', 'android.intent.category.LAUNCHER', '1'],
        { timeout: 10000, env: RICH_ENV }
      );
      return NextResponse.json({ ok: true, message: `Launched ${ANDROID_PACKAGE_ID} on ${target.serial}.` });
    }

    if (action === 'adb_input') {
      const { devices } = await listAdbDevicesAndAvds();
      const target =
        (body.serial ? devices.find((d) => d.serial === body.serial && d.state === 'device') : null) ||
        devices.find((d) => d.state === 'device');
      if (!target) {
        return NextResponse.json({ ok: false, error: 'No online Android device/emulator.' }, { status: 404 });
      }

      const inputType = String(body.type || 'tap');
      if (inputType === 'key') {
        const keyCode = String(body.keyCode || 'KEYCODE_BACK').replace(/[^A-Z0-9_]/g, '');
        await execFileAsync('adb', ['-s', target.serial, 'shell', 'input', 'keyevent', keyCode], {
          timeout: 5000,
          env: RICH_ENV,
        });
      } else if (inputType === 'swipe') {
        const x1 = Math.round(Number(body.x1 || 500));
        const y1 = Math.round(Number(body.y1 || 1400));
        const x2 = Math.round(Number(body.x2 || 500));
        const y2 = Math.round(Number(body.y2 || 600));
        await execFileAsync(
          'adb',
          ['-s', target.serial, 'shell', 'input', 'swipe', String(x1), String(y1), String(x2), String(y2), '260'],
          { timeout: 5000, env: RICH_ENV }
        );
      } else {
        // Fractional tap normalized [0..1] scaled to physical `wm size`
        const fx = Math.max(0, Math.min(1, Number(body.fx ?? 0.5)));
        const fy = Math.max(0, Math.min(1, Number(body.fy ?? 0.5)));
        let physW = 1080;
        let physH = 2400;
        try {
          const { stdout } = await execFileAsync('adb', ['-s', target.serial, 'shell', 'wm', 'size'], {
            timeout: 4000,
            env: RICH_ENV,
          });
          const m = stdout.match(/(\d+)x(\d+)/);
          if (m) {
            physW = Number(m[1]);
            physH = Number(m[2]);
          }
        } catch {}
        const x = Math.round(fx * physW);
        const y = Math.round(fy * physH);
        await execFileAsync('adb', ['-s', target.serial, 'shell', 'input', 'tap', String(x), String(y)], {
          timeout: 5000,
          env: RICH_ENV,
        });
      }
      return NextResponse.json({ ok: true });
    }

    if (action === 'trigger_github_web_preview') {
      if (!cfg.githubToken) {
        return NextResponse.json(
          { ok: false, error: 'GitHub Token not configured in .play-cicd-config.json.' },
          { status: 400 }
        );
      }
      const dispatchRes = await ghFetch(
        cfg,
        `/actions/workflows/${WEB_WORKFLOW_FILE}/dispatches`,
        {
          method: 'POST',
          body: JSON.stringify({
            ref: cfg.branch,
            inputs: { branch: cfg.branch },
          }),
        }
      );
      if (!dispatchRes.ok) {
        return NextResponse.json(
          {
            ok: false,
            error:
              dispatchRes.data?.message ||
              `GitHub workflow dispatch failed (${dispatchRes.status}). Make sure ${WEB_WORKFLOW_FILE} is pushed to ${cfg.branch}.`,
          },
          { status: dispatchRes.status || 500 }
        );
      }
      return NextResponse.json({
        ok: true,
        message: 'GitHub Actions UI Web Preview workflow started (no Play Store actions).',
      });
    }

    if (action === 'download_github_artifact') {
      const artifactId = Number(body.artifactId);
      const shortSha = String(body.shortSha || 'github');
      if (!cfg.githubToken || !artifactId) {
        return NextResponse.json({ ok: false, error: 'Missing GitHub token or artifactId.' }, { status: 400 });
      }
      const dlUrl = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/actions/artifacts/${artifactId}/zip`;
      const res = await fetch(dlUrl, {
        headers: {
          Authorization: `Bearer ${cfg.githubToken}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      });
      if (!res.ok) {
        return NextResponse.json({ ok: false, error: `GitHub artifact download failed (${res.status}).` }, { status: 500 });
      }
      const buf = Buffer.from(await res.arrayBuffer());
      const tmpZip = path.join('/tmp', `nsc-emulator-${artifactId}.zip`);
      fs.writeFileSync(tmpZip, buf);

      const destDir = getEmulatorDir();
      fs.rmSync(destDir, { recursive: true, force: true });
      fs.mkdirSync(destDir, { recursive: true });
      await execFileAsync('unzip', ['-oq', tmpZip, '-d', destDir], { timeout: 30000, env: RICH_ENV });
      fs.rmSync(tmpZip, { force: true });

      const pubspec = readPubspecVersion();
      fs.writeFileSync(
        path.join(destDir, 'emulator-meta.json'),
        JSON.stringify(
          {
            shortSha,
            branch: cfg.branch,
            builtAt: new Date().toISOString(),
            source: 'github-artifact',
            versionName: pubspec.versionName,
            buildNumber: pubspec.buildNumber,
          },
          null,
          2
        )
      );

      return NextResponse.json({ ok: true, message: `Loaded GitHub Actions UI build (${shortSha}) into emulator.` });
    }

    if (action === 'sync_and_build_local') {
      if (!fs.existsSync(MOBILE_ROOT)) {
        if (!cfg.githubToken) {
          return NextResponse.json(
            {
              ok: false,
              error: 'Live Cloud admin needs a connected GitHub Token (via CI/CD Bridge) to trigger a cloud emulator rebuild.',
            },
            { status: 400 }
          );
        }
        const dispatchRes = await ghFetch(
          cfg,
          `/actions/workflows/${WEB_WORKFLOW_FILE}/dispatches`,
          {
            method: 'POST',
            body: JSON.stringify({
              ref: cfg.branch,
              inputs: { branch: cfg.branch },
            }),
          }
        );
        if (!dispatchRes.ok) {
          return NextResponse.json(
            {
              ok: false,
              error:
                dispatchRes.data?.message ||
                `GitHub Actions Web Preview dispatch failed (${dispatchRes.status}).`,
            },
            { status: dispatchRes.status || 500 }
          );
        }
        return NextResponse.json({
          ok: true,
          cloudTriggered: true,
          message: 'Cloud Browser Emulator build started on GitHub Actions CI! Streaming live steps below.',
        });
      }
      const current = readLocalBuildStatus();
      if (current.active) {
        return NextResponse.json({
          ok: true,
          alreadyRunning: true,
          message: 'Emulator build is already running — streaming live logs.',
        });
      }
      const pullFromGitHub = body.pullFromGitHub !== false;
      await startAsyncLocalWebBuild(cfg, pullFromGitHub, req.headers.get('authorization') || undefined);
      return NextResponse.json({
        ok: true,
        started: true,
        message: 'Browser Emulator UI build started — watching live steps & logs.',
      });
    }

    if (action === 'cancel_local_build') {
      const current = readLocalBuildStatus();
      if (current.active && current.pid && current.pid !== process.pid) {
        try {
          process.kill(current.pid, 'SIGTERM');
        } catch {}
      }
      writeLocalBuildStatus({
        active: false,
        mode: current.mode,
        status: 'failed',
        stage: 'Cancelled by admin',
        stepIndex: current.stepIndex,
        totalSteps: current.totalSteps,
        percent: current.percent,
        startedAt: current.startedAt,
        finishedAt: new Date().toISOString(),
        error: 'Cancelled',
      });
      appendLocalBuildLog('Build cancelled by admin.');
      return NextResponse.json({ ok: true, message: 'Cancelled local build.' });
    }

    return NextResponse.json({ ok: false, error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || 'Emulator API error' }, { status: 500 });
  }
}
