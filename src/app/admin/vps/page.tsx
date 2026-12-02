'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { ApiService } from '@/lib/api-service';
import { toast } from 'sonner';
import {
  Activity,
  Cpu,
  HardDrive,
  Network,
  Server,
  Container,
  Globe,
  Database,
  ShieldAlert,
  Users,
  Terminal,
  FileText,
  Clock,
  Sparkles,
  RefreshCw,
  Play,
  Square,
  RotateCcw,
  Trash2,
  FolderOpen,
  File,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Wifi,
  Lock,
  Archive,
  Send,
} from 'lucide-react';

type VpsTab =
  | 'overview'
  | 'cpu_ram'
  | 'storage_files'
  | 'network_firewall'
  | 'processes'
  | 'services'
  | 'docker'
  | 'websites_ssl'
  | 'database'
  | 'users_ssh'
  | 'logs'
  | 'cron_backups'
  | 'ai_alerts'
  | 'console';

const TABS: Array<{ id: VpsTab; label: string; icon: any }> = [
  { id: 'overview', label: 'Live Overview', icon: Activity },
  { id: 'cpu_ram', label: 'CPU & RAM', icon: Cpu },
  { id: 'storage_files', label: 'Storage & Files', icon: HardDrive },
  { id: 'network_firewall', label: 'Network & Firewall', icon: Network },
  { id: 'processes', label: 'Processes', icon: Terminal },
  { id: 'services', label: 'Services & PM2', icon: Server },
  { id: 'docker', label: 'Docker', icon: Container },
  { id: 'websites_ssl', label: 'Websites & SSL', icon: Globe },
  { id: 'database', label: 'Database & SQL', icon: Database },
  { id: 'users_ssh', label: 'Users & SSH', icon: Users },
  { id: 'logs', label: 'Logs Centre', icon: FileText },
  { id: 'cron_backups', label: 'Cron & Backups', icon: Clock },
  { id: 'ai_alerts', label: 'AI & Alerts', icon: Sparkles },
  { id: 'console', label: 'Web Console', icon: Terminal },
];

function fmtBytes(bytes: number) {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, i)).toFixed(i >= 2 ? 2 : 0)} ${units[i]}`;
}

function fmtUptime(sec: number) {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${d}d ${h}h ${m}m`;
}

export default function VpsControlCentrePage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialTab = (searchParams.get('tab') as VpsTab) || 'overview';
  const [tab, setTab] = useState<VpsTab>(initialTab);
  const [unlocked, setUnlocked] = useState(false);
  const [pinCode, setPinCode] = useState('');
  const [pinError, setPinError] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [overview, setOverview] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  // Module states
  const [processes, setProcesses] = useState<any[]>([]);
  const [procSearch, setProcSearch] = useState('');
  const [servicesData, setServicesData] = useState<{ services: any[]; pm2Apps: any[] }>({ services: [], pm2Apps: [] });
  const [svcLogOutput, setSvcLogOutput] = useState('');
  const [dockerData, setDockerData] = useState<any>(null);
  const [portsData, setPortsData] = useState<{ ports: any[]; ufwStatus: string }>({ ports: [], ufwStatus: '' });
  const [fwTarget, setFwTarget] = useState('');
  const [filesData, setFilesData] = useState<{ path: string; items: any[] }>({ path: '/root', items: [] });
  const [editingFile, setEditingFile] = useState<{ path: string; content: string } | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [webData, setWebData] = useState<{ sites: any[]; sslCerts: string[] }>({ sites: [], sslCerts: [] });
  const [dbData, setDbData] = useState<any>(null);
  const [sqlText, setSqlText] = useState('SELECT table_name, table_type FROM information_schema.tables WHERE table_schema = \'public\' LIMIT 20;');
  const [sqlResult, setSqlResult] = useState<any>(null);
  const [usersData, setUsersData] = useState<any>(null);
  const [logSource, setLogSource] = useState('pm2');
  const [logContent, setLogContent] = useState('');
  const [cronBackups, setCronBackups] = useState<any>(null);
  const [netHost, setNetHost] = useState('8.8.8.8');
  const [netOut, setNetOut] = useState('');
  const [alertsData, setAlertsData] = useState<{ rules: any[]; events: any[] }>({ rules: [], events: [] });
  const [aiPrompt, setAiPrompt] = useState('Server ki RAM 90% se upar jaaye to alert bhejo aur top processes dikhao');
  const [aiResult, setAiResult] = useState<any>(null);
  const [consoleCwd, setConsoleCwd] = useState('/root');
  const [consoleInput, setConsoleInput] = useState('');
  const [consoleHistory, setConsoleHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [consoleRunning, setConsoleRunning] = useState(false);
  const [consoleEntries, setConsoleEntries] = useState<
    Array<{ cmd: string; cwd: string; stdout: string; stderr: string; exitCode: number; ms: number }>
  >([]);
  const consoleEndRef = React.useRef<HTMLDivElement>(null);
  const consoleInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [consoleEntries]);

  const runConsoleCommand = async (rawCmd?: string) => {
    const cmd = (rawCmd ?? consoleInput).trim();
    if (!cmd || consoleRunning) return;
    if (cmd === 'clear') {
      setConsoleEntries([]);
      setConsoleInput('');
      return;
    }
    setConsoleRunning(true);
    setConsoleHistory((h) => [cmd, ...h.filter((x) => x !== cmd)].slice(0, 50));
    setHistoryIdx(-1);
    if (!rawCmd) setConsoleInput('');
    try {
      const res = await ApiService.post('/admin/vps/console', { command: cmd, cwd: consoleCwd });
      if (res?.cwd) setConsoleCwd(res.cwd);
      setConsoleEntries((prev) => [
        ...prev,
        {
          cmd,
          cwd: consoleCwd,
          stdout: res?.stdout || '',
          stderr: res?.stderr || (res?.success === false ? res?.message || 'Error' : ''),
          exitCode: res?.exitCode ?? (res?.success ? 0 : 1),
          ms: res?.durationMs ?? 0,
        },
      ]);
    } finally {
      setConsoleRunning(false);
    }
  };

  useEffect(() => {
    const t = searchParams.get('tab') as VpsTab;
    if (t && TABS.some((x) => x.id === t)) setTab(t);
  }, [searchParams]);

  const loadOverview = async () => {
    const res = await ApiService.get('/admin/vps/overview');
    if (res?.data) setOverview(res.data);
  };

  const loadTabData = async (currentTab: VpsTab) => {
    setLoading(true);
    try {
      await loadOverview();
      if (currentTab === 'processes') {
        const res = await ApiService.get('/admin/vps/processes');
        if (res?.processes) setProcesses(res.processes);
      } else if (currentTab === 'services') {
        const res = await ApiService.get('/admin/vps/services');
        if (res?.services) setServicesData({ services: res.services, pm2Apps: res.pm2Apps || [] });
      } else if (currentTab === 'docker') {
        const res = await ApiService.get('/admin/vps/docker');
        setDockerData(res);
      } else if (currentTab === 'network_firewall') {
        const res = await ApiService.get('/admin/vps/ports-firewall');
        if (res?.ports) setPortsData({ ports: res.ports, ufwStatus: res.ufwStatus || '' });
      } else if (currentTab === 'storage_files') {
        const res = await ApiService.get(`/admin/vps/files?path=${encodeURIComponent(filesData.path || '/root')}`);
        if (res?.items) setFilesData({ path: res.path, items: res.items });
      } else if (currentTab === 'websites_ssl') {
        const res = await ApiService.get('/admin/vps/websites-ssl');
        if (res?.sites) setWebData({ sites: res.sites, sslCerts: res.sslCerts || [] });
      } else if (currentTab === 'database') {
        const res = await ApiService.get('/admin/vps/database');
        setDbData(res);
      } else if (currentTab === 'users_ssh') {
        const res = await ApiService.get('/admin/vps/users-ssh');
        setUsersData(res);
      } else if (currentTab === 'logs') {
        const res = await ApiService.get(`/admin/vps/logs?source=${encodeURIComponent(logSource)}`);
        if (res?.content !== undefined) setLogContent(res.content);
      } else if (currentTab === 'cron_backups') {
        const res = await ApiService.get('/admin/vps/cron-backups');
        setCronBackups(res);
      } else if (currentTab === 'ai_alerts') {
        const res = await ApiService.get('/admin/vps/alerts');
        if (res?.rules) setAlertsData({ rules: res.rules, events: res.events || [] });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && sessionStorage.getItem('vps_command_unlocked') === 'true') {
      setUnlocked(true);
    }
  }, []);

  useEffect(() => {
    if (!unlocked) return;
    loadTabData(tab);
  }, [tab, logSource, unlocked]);

  useEffect(() => {
    if (!autoRefresh || !unlocked) return;
    const timer = setInterval(() => {
      loadOverview();
    }, 5000);
    return () => clearInterval(timer);
  }, [autoRefresh, unlocked]);

  const switchTab = (next: VpsTab) => {
    setTab(next);
    router.replace(`/admin/vps?tab=${next}`);
  };

  const filteredProcesses = useMemo(() => {
    const q = procSearch.trim().toLowerCase();
    if (!q) return processes;
    return processes.filter((p) => p.command.toLowerCase().includes(q) || String(p.pid).includes(q) || p.user.toLowerCase().includes(q));
  }, [processes, procSearch]);

  const historyPoints = overview?.history || [];

  if (!unlocked) {
    const submitPin = (e: React.FormEvent) => {
      e.preventDefault();
      if (pinCode.trim() === '991061') {
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('vps_command_unlocked', 'true');
        }
        setUnlocked(true);
        setPinError(false);
        toast.success('VPS & Infrastructure Unlocked');
      } else {
        setPinError(true);
        toast.error('Incorrect Password / PIN');
      }
    };

    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        <form
          onSubmit={submitPin}
          className="w-full max-w-sm bg-slate-900 text-white border border-slate-700 rounded-2xl p-6 shadow-2xl space-y-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base">VPS &amp; Infrastructure Locked</h2>
              <p className="text-xs text-slate-400">Enter Master Security PIN to access server controls</p>
            </div>
          </div>

          <input
            type="password"
            autoFocus
            value={pinCode}
            onChange={(e) => {
              setPinCode(e.target.value);
              setPinError(false);
            }}
            placeholder="Enter 6-digit PIN"
            className={`w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border text-sm font-mono tracking-widest focus:outline-none ${
              pinError ? 'border-rose-500 text-rose-300' : 'border-slate-700 text-white focus:border-blue-500'
            }`}
          />
          {pinError && <div className="text-xs text-rose-400 font-semibold">Invalid PIN. Please enter the master PIN.</div>}

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm cursor-pointer"
          >
            Unlock VPS Command Centre
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Server className="w-5 h-5 text-blue-600" />
            VPS Command &amp; Monitoring Centre
          </h1>
          <p className="text-xs text-gray-500">
            {overview ? `${overview.hostname} • ${overview.platform} • Uptime ${fmtUptime(overview.uptimeSec)}` : 'Connecting to VPS telemetry...'}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {overview && (
            <span
              className={`px-2.5 py-1 rounded-full font-bold border ${
                overview.healthScore >= 80
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : overview.healthScore >= 50
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              Health Score: {overview.healthScore}/100
            </span>
          )}
          <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border bg-white cursor-pointer font-semibold">
            <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} />
            Live 5s
          </label>
          <button
            type="button"
            onClick={() => loadTabData(tab)}
            className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') sessionStorage.removeItem('vps_command_unlocked');
              setUnlocked(false);
              setPinCode('');
            }}
            className="px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 font-semibold flex items-center gap-1 cursor-pointer"
            title="Lock VPS Command Centre"
          >
            <Lock className="w-3.5 h-3.5" /> Lock
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="bg-white border border-gray-200 rounded-xl p-1.5 flex overflow-x-auto md:flex-wrap gap-1 text-xs no-scrollbar">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => switchTab(t.id)}
              className={`px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition cursor-pointer ${
                active ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. LIVE OVERVIEW */}
      {tab === 'overview' && overview && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="bg-white border rounded-xl p-3.5 space-y-1">
              <div className="text-gray-500 font-semibold">CPU Usage</div>
              <div className="text-2xl font-extrabold text-blue-600">{overview.cpu.usedPct}%</div>
              <div className="text-[11px] text-gray-500">{overview.cpu.cores} Cores • Load {overview.loadAvg.join(' / ')}</div>
            </div>
            <div className="bg-white border rounded-xl p-3.5 space-y-1">
              <div className="text-gray-500 font-semibold">RAM Usage</div>
              <div className="text-2xl font-extrabold text-violet-600">{overview.memory.usedPct}%</div>
              <div className="text-[11px] text-gray-500">
                {fmtBytes(overview.memory.used)} / {fmtBytes(overview.memory.total)}
              </div>
            </div>
            <div className="bg-white border rounded-xl p-3.5 space-y-1">
              <div className="text-gray-500 font-semibold">Root Disk</div>
              <div className="text-2xl font-extrabold text-amber-600">{overview.rootDisk.usedPct}%</div>
              <div className="text-[11px] text-gray-500">
                {fmtBytes(overview.rootDisk.used)} / {fmtBytes(overview.rootDisk.size)}
              </div>
            </div>
            <div className="bg-white border rounded-xl p-3.5 space-y-1">
              <div className="text-gray-500 font-semibold">Network Speed</div>
              <div className="text-lg font-extrabold text-emerald-600">
                ↓ {overview.network.rxKbps} KB/s • ↑ {overview.network.txKbps} KB/s
              </div>
              <div className="text-[11px] text-gray-500">
                Total: ↓ {fmtBytes(overview.network.totalRx)} / ↑ {fmtBytes(overview.network.totalTx)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
            <div className="bg-white border rounded-xl p-3">
              <div className="text-gray-500">Processes</div>
              <div className="text-lg font-bold">{overview.counts.processes}</div>
            </div>
            <div className="bg-white border rounded-xl p-3">
              <div className="text-gray-500">Services Running</div>
              <div className="text-lg font-bold">{overview.counts.servicesRunning}</div>
            </div>
            <div className="bg-white border rounded-xl p-3">
              <div className="text-gray-500">Active Connections</div>
              <div className="text-lg font-bold">{overview.counts.activeConnections}</div>
            </div>
            <div className="bg-white border rounded-xl p-3">
              <div className="text-gray-500">Docker Running</div>
              <div className="text-lg font-bold">{overview.counts.dockerRunning}</div>
            </div>
            <div className="bg-white border rounded-xl p-3">
              <div className="text-gray-500">PostgreSQL Health</div>
              <div className={`text-lg font-bold ${overview.databaseHealthy ? 'text-emerald-600' : 'text-rose-600'}`}>
                {overview.databaseHealthy ? 'Healthy' : 'Down'}
              </div>
            </div>
          </div>

          {/* Live Historical Resource Graph */}
          <div className="bg-white border rounded-xl p-4 space-y-2 text-xs">
            <div className="font-bold text-gray-800">Live Resource Consumption History (CPU % &amp; RAM %)</div>
            <div className="flex items-end gap-1 h-32 pt-4">
              {historyPoints.map((pt: any, idx: number) => (
                <div key={idx} className="flex-1 flex items-end gap-0.5 h-full" title={`CPU ${pt.cpuPct}% | RAM ${pt.ramPct}%`}>
                  <div className="flex-1 bg-blue-500/80 rounded-t" style={{ height: `${Math.max(4, pt.cpuPct)}%` }} />
                  <div className="flex-1 bg-violet-500/80 rounded-t" style={{ height: `${Math.max(4, pt.ramPct)}%` }} />
                </div>
              ))}
            </div>
            <div className="flex gap-4 text-[11px] text-gray-500">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-blue-500 rounded-xs" /> CPU %</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-violet-500 rounded-xs" /> RAM %</span>
              {overview.temperatureC !== null && <span>CPU Temp: {overview.temperatureC}°C</span>}
            </div>
          </div>
        </div>
      )}

      {/* 2. CPU & RAM */}
      {tab === 'cpu_ram' && overview && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="bg-white border rounded-xl p-4 space-y-3">
            <div className="font-bold text-sm">CPU Architecture &amp; Per-Core Utilization</div>
            <div className="text-gray-600">{overview.cpu.model} ({overview.cpu.cores} logical cores @ {overview.cpu.speedMhz} MHz)</div>
            <div className="space-y-2">
              {overview.cpu.perCore.map((pct: number, i: number) => (
                <div key={i} className="space-y-0.5">
                  <div className="flex justify-between font-mono">
                    <span>Core {i}</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border rounded-xl p-4 space-y-3">
            <div className="font-bold text-sm">Detailed Memory &amp; Swap Breakdown</div>
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-lg bg-slate-50 border">Total RAM: <b>{fmtBytes(overview.memory.total)}</b></div>
              <div className="p-2.5 rounded-lg bg-slate-50 border">Used RAM: <b>{fmtBytes(overview.memory.used)}</b></div>
              <div className="p-2.5 rounded-lg bg-slate-50 border">Available RAM: <b>{fmtBytes(overview.memory.available)}</b></div>
              <div className="p-2.5 rounded-lg bg-slate-50 border">Free RAM: <b>{fmtBytes(overview.memory.free)}</b></div>
              <div className="p-2.5 rounded-lg bg-slate-50 border">Cached: <b>{fmtBytes(overview.memory.cached)}</b></div>
              <div className="p-2.5 rounded-lg bg-slate-50 border">Buffers: <b>{fmtBytes(overview.memory.buffers)}</b></div>
              <div className="p-2.5 rounded-lg bg-slate-50 border">Shared Memory: <b>{fmtBytes(overview.memory.shared)}</b></div>
              <div className="p-2.5 rounded-lg bg-slate-50 border">Swap: <b>{fmtBytes(overview.memory.swapUsed)} / {fmtBytes(overview.memory.swapTotal)} ({overview.memory.swapPct}%)</b></div>
            </div>
          </div>
        </div>
      )}

      {/* 3. STORAGE & FILE MANAGER */}
      {tab === 'storage_files' && (
        <div className="space-y-4 text-xs">
          {overview && (
            <div className="bg-white border rounded-xl p-4 space-y-2">
              <div className="font-bold text-sm">Partitions &amp; Mount Points</div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="border-b text-gray-500">
                    <tr><th className="py-1.5">Filesystem</th><th>Type</th><th>Mount</th><th>Used</th><th>Available</th><th>Total</th><th>%</th></tr>
                  </thead>
                  <tbody>
                    {overview.disks.map((d: any, i: number) => (
                      <tr key={i} className="border-b last:border-0">
                        <td className="py-1.5 font-mono">{d.filesystem}</td>
                        <td>{d.type}</td>
                        <td className="font-mono">{d.mount}</td>
                        <td>{fmtBytes(d.used)}</td>
                        <td>{fmtBytes(d.available)}</td>
                        <td>{fmtBytes(d.size)}</td>
                        <td className="font-bold">{d.usedPct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="bg-white border rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono font-bold">
                <FolderOpen className="w-4 h-4 text-amber-500" />
                <input
                  value={filesData.path}
                  onChange={(e) => setFilesData({ ...filesData, path: e.target.value })}
                  className="px-2 py-1 border rounded w-72"
                />
                <button
                  type="button"
                  onClick={() => loadTabData('storage_files')}
                  className="px-2.5 py-1 rounded bg-slate-900 text-white cursor-pointer"
                >
                  Open
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="New folder name"
                  className="px-2 py-1 border rounded"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!newFolderName.trim()) return;
                    await ApiService.post('/admin/vps/files/action', {
                      action: 'mkdir',
                      targetPath: `${filesData.path}/${newFolderName.trim()}`,
                    });
                    setNewFolderName('');
                    loadTabData('storage_files');
                  }}
                  className="px-2.5 py-1 rounded bg-blue-600 text-white font-bold cursor-pointer"
                >
                  + Folder
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="border rounded-lg max-h-80 overflow-y-auto divide-y">
                {filesData.items.map((item) => (
                  <div key={item.path} className="p-2 flex items-center justify-between hover:bg-slate-50">
                    <button
                      type="button"
                      onClick={async () => {
                        if (item.isDir) {
                          const res = await ApiService.get(`/admin/vps/files?path=${encodeURIComponent(item.path)}`);
                          if (res?.items) setFilesData({ path: res.path, items: res.items });
                        } else {
                          const res = await ApiService.post('/admin/vps/files/action', {
                            action: 'read',
                            targetPath: item.path,
                          });
                          if (res?.content !== undefined) setEditingFile({ path: item.path, content: res.content });
                        }
                      }}
                      className="flex items-center gap-2 text-left font-medium cursor-pointer truncate"
                    >
                      {item.isDir ? <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" /> : <File className="w-4 h-4 text-slate-400 shrink-0" />}
                      <span className="truncate">{item.name}</span>
                    </button>
                    <div className="flex items-center gap-2 text-[10px] text-gray-500 shrink-0">
                      <span>{item.isDir ? 'DIR' : fmtBytes(item.size)}</span>
                      <span>chmod {item.mode}</span>
                    </div>
                  </div>
                ))}
              </div>

              {editingFile && (
                <div className="border rounded-lg p-2.5 space-y-2">
                  <div className="flex items-center justify-between font-mono font-bold text-[11px]">
                    <span className="truncate">{editingFile.path}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await ApiService.post('/admin/vps/files/action', {
                          action: 'write',
                          targetPath: editingFile.path,
                          content: editingFile.content,
                        });
                        toast.success('File saved on VPS');
                      }}
                      className="px-2.5 py-1 rounded bg-emerald-600 text-white cursor-pointer"
                    >
                      Save File
                    </button>
                  </div>
                  <textarea
                    rows={12}
                    value={editingFile.content}
                    onChange={(e) => setEditingFile({ ...editingFile, content: e.target.value })}
                    className="w-full p-2 border rounded font-mono text-[11px] bg-slate-950 text-slate-100"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. NETWORK & FIREWALL */}
      {tab === 'network_firewall' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="bg-white border rounded-xl p-4 space-y-3">
            <div className="font-bold text-sm">Listening Ports &amp; Process Mapping</div>
            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-left">
                <thead className="border-b text-gray-500"><tr><th>Proto</th><th>Local Address</th><th>Process</th></tr></thead>
                <tbody>
                  {portsData.ports.map((p, i) => (
                    <tr key={i} className="border-b last:border-0">
                      <td className="py-1 font-bold uppercase">{p.proto}</td>
                      <td className="font-mono">{p.localAddr}</td>
                      <td className="font-mono text-[11px] text-gray-600 truncate max-w-[200px]">{p.process}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pt-2 border-t flex gap-2">
              <input value={netHost} onChange={(e) => setNetHost(e.target.value)} className="px-2.5 py-1.5 border rounded-lg flex-1" placeholder="Host or IP" />
              <button
                type="button"
                onClick={async () => {
                  const res = await ApiService.post('/admin/vps/network/tool', { tool: 'ping', host: netHost });
                  setNetOut(res?.data?.stdout || res?.data?.stderr || '');
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold cursor-pointer"
              >
                Ping
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await ApiService.post('/admin/vps/network/tool', { tool: 'dns', host: netHost });
                  setNetOut(JSON.stringify(res?.data?.records || [], null, 2));
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-white font-bold cursor-pointer"
              >
                DNS Lookup
              </button>
            </div>
            {netOut && <pre className="p-2 rounded bg-slate-950 text-slate-100 font-mono text-[10px] max-h-36 overflow-auto">{netOut}</pre>}
          </div>

          <div className="bg-white border rounded-xl p-4 space-y-3">
            <div className="font-bold text-sm">UFW Firewall Rules</div>
            <div className="flex gap-2">
              <input value={fwTarget} onChange={(e) => setFwTarget(e.target.value)} placeholder="Port (e.g. 8080/tcp) or IP" className="px-2.5 py-1.5 border rounded-lg flex-1" />
              <button
                type="button"
                onClick={async () => {
                  await ApiService.post('/admin/vps/firewall/action', { action: 'allow', target: fwTarget });
                  toast.success('Allow rule applied');
                  loadTabData('network_firewall');
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
              >
                Allow
              </button>
              <button
                type="button"
                onClick={async () => {
                  await ApiService.post('/admin/vps/firewall/action', { action: 'deny', target: fwTarget });
                  toast.success('Deny rule applied');
                  loadTabData('network_firewall');
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
              >
                Deny
              </button>
            </div>
            <pre className="p-3 rounded-lg bg-slate-950 text-emerald-300 font-mono text-[11px] max-h-72 overflow-auto">{portsData.ufwStatus}</pre>
          </div>
        </div>
      )}

      {/* 5. PROCESSES */}
      {tab === 'processes' && (
        <div className="bg-white border rounded-xl p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="font-bold text-sm">Running Processes ({filteredProcesses.length})</div>
            <input
              value={procSearch}
              onChange={(e) => setProcSearch(e.target.value)}
              placeholder="Search PID, user, command..."
              className="px-3 py-1.5 border rounded-lg w-64"
            />
          </div>
          <div className="max-h-[480px] overflow-y-auto">
            <table className="w-full text-left">
              <thead className="border-b text-gray-500">
                <tr><th className="py-1.5">PID</th><th>User</th><th>CPU %</th><th>RAM %</th><th>State</th><th>Command</th><th>Action</th></tr>
              </thead>
              <tbody>
                {filteredProcesses.map((p) => (
                  <tr key={p.pid} className="border-b last:border-0 hover:bg-slate-50">
                    <td className="py-1.5 font-mono">{p.pid}</td>
                    <td>{p.user}</td>
                    <td className="font-bold text-blue-600">{p.cpu}%</td>
                    <td className="font-bold text-violet-600">{p.mem}%</td>
                    <td>{p.stat}</td>
                    <td className="font-mono">{p.command}</td>
                    <td>
                      <button
                        type="button"
                        onClick={async () => {
                          await ApiService.post('/admin/vps/processes/action', { pid: p.pid, action: 'kill' });
                          toast.success(`Sent SIGTERM to PID ${p.pid}`);
                          loadTabData('processes');
                        }}
                        className="px-2 py-0.5 rounded bg-rose-50 text-rose-600 font-bold cursor-pointer"
                      >
                        Kill
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. SERVICES & PM2 */}
      {tab === 'services' && (
        <div className="space-y-4 text-xs">
          <div className="bg-white border rounded-xl p-4 space-y-2">
            <div className="font-bold text-sm">PM2 Applications</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {servicesData.pm2Apps.map((app: any) => (
                <div key={app.pm_id} className="p-3 rounded-lg border bg-slate-50 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-sm">{app.name}</div>
                    <div className="text-gray-500">
                      Status: <b>{app.pm2_env?.status}</b> • CPU: {app.monit?.cpu ?? 0}% • RAM: {fmtBytes(app.monit?.memory ?? 0)}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={async () => {
                        await ApiService.post('/admin/vps/services/action', { kind: 'pm2', name: app.name, action: 'restart' });
                        toast.success(`Restarted ${app.name}`);
                        loadTabData('services');
                      }}
                      className="px-2.5 py-1 rounded bg-blue-600 text-white font-bold cursor-pointer"
                    >
                      Restart
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await ApiService.post('/admin/vps/services/action', { kind: 'pm2', name: app.name, action: 'logs' });
                        setSvcLogOutput(res?.result?.stdout || '');
                      }}
                      className="px-2.5 py-1 rounded bg-slate-800 text-white font-bold cursor-pointer"
                    >
                      Logs
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border rounded-xl p-4 space-y-2">
            <div className="font-bold text-sm">Systemd Services</div>
            <div className="max-h-72 overflow-y-auto divide-y">
              {servicesData.services.map((s) => (
                <div key={s.name} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-bold">{s.name}</span>{' '}
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${s.active === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                      {s.active}/{s.sub}
                    </span>
                    <div className="text-[11px] text-gray-500">{s.description}</div>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={async () => {
                        await ApiService.post('/admin/vps/services/action', { name: s.name, action: 'restart' });
                        toast.success(`Restarted ${s.name}`);
                        loadTabData('services');
                      }}
                      className="px-2 py-1 rounded bg-blue-50 text-blue-700 font-bold cursor-pointer"
                    >
                      Restart
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await ApiService.post('/admin/vps/services/action', { name: s.name, action: 'logs' });
                        setSvcLogOutput(res?.result?.stdout || '');
                      }}
                      className="px-2 py-1 rounded bg-slate-100 text-slate-700 font-bold cursor-pointer"
                    >
                      Logs
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {svcLogOutput && <pre className="p-3 rounded bg-slate-950 text-slate-100 font-mono text-[10px] max-h-48 overflow-auto">{svcLogOutput}</pre>}
          </div>
        </div>
      )}

      {/* 7. DOCKER */}
      {tab === 'docker' && dockerData && (
        <div className="bg-white border rounded-xl p-4 space-y-3 text-xs">
          <div className="font-bold text-sm">Docker Containers ({dockerData.containers?.length || 0}) • Images ({dockerData.images?.length || 0})</div>
          <div className="space-y-2">
            {(dockerData.containers || []).map((c: any) => (
              <div key={c.ID} className="p-3 rounded-lg border bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold">{c.Names} <span className="text-gray-400 font-mono">({c.Image})</span></div>
                  <div className="text-[11px] text-gray-500">{c.Status} • Ports: {c.Ports || 'none'}</div>
                </div>
                <div className="flex gap-1">
                  {(['start', 'stop', 'restart', 'logs'] as const).map((act) => (
                    <button
                      key={act}
                      type="button"
                      onClick={async () => {
                        const res = await ApiService.post('/admin/vps/docker/action', { id: c.ID, action: act });
                        if (act === 'logs') setSvcLogOutput(res?.result?.stdout || res?.result?.stderr || '');
                        else {
                          toast.success(`Docker ${act} executed`);
                          loadTabData('docker');
                        }
                      }}
                      className="px-2.5 py-1 rounded bg-white border hover:bg-gray-100 font-bold capitalize cursor-pointer"
                    >
                      {act}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {svcLogOutput && <pre className="p-3 rounded bg-slate-950 text-slate-100 font-mono text-[10px] max-h-48 overflow-auto">{svcLogOutput}</pre>}
        </div>
      )}

      {/* 8. WEBSITES & SSL */}
      {tab === 'websites_ssl' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="bg-white border rounded-xl p-4 space-y-2">
            <div className="font-bold text-sm">Nginx Virtual Hosts ({webData.sites.length})</div>
            {webData.sites.map((s) => (
              <div key={s.name} className="p-3 rounded-lg border bg-slate-50 space-y-1">
                <div className="flex items-center justify-between font-bold">
                  <span>{s.name}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] ${s.hasSsl ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                    {s.hasSsl ? 'SSL Enabled' : 'HTTP Only'}
                  </span>
                </div>
                <div className="text-gray-600">Domains: {s.domains}</div>
                {s.proxy && <div className="font-mono text-[11px] text-blue-700">Proxy: {s.proxy}</div>}
              </div>
            ))}
          </div>
          <div className="bg-white border rounded-xl p-4 space-y-2">
            <div className="font-bold text-sm">Let&apos;s Encrypt SSL Certificates ({webData.sslCerts.length})</div>
            {webData.sslCerts.length === 0 ? (
              <div className="text-gray-500">No Let&apos;s Encrypt certificates found in /etc/letsencrypt/live.</div>
            ) : (
              webData.sslCerts.map((c) => (
                <div key={c} className="p-2.5 rounded-lg border bg-emerald-50/40 font-mono font-bold text-emerald-800">{c}</div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 9. DATABASE & SQL */}
      {tab === 'database' && dbData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="bg-white border rounded-xl p-4 space-y-2">
            <div className="font-bold text-sm">{dbData.engine} Tables • Active Connections: {dbData.activeConnections}</div>
            <div className="max-h-80 overflow-y-auto">
              <table className="w-full text-left">
                <thead className="border-b text-gray-500"><tr><th className="py-1.5">Table</th><th>Rows</th><th>Size</th></tr></thead>
                <tbody>
                  {(dbData.tables || []).map((t: any) => (
                    <tr key={t.table_name} className="border-b last:border-0">
                      <td className="py-1 font-mono">{t.table_name}</td>
                      <td>{String(t.row_count)}</td>
                      <td className="font-bold">{t.total_size}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="bg-white border rounded-xl p-4 space-y-2">
            <div className="font-bold text-sm">SQL Query Console</div>
            <textarea rows={4} value={sqlText} onChange={(e) => setSqlText(e.target.value)} className="w-full p-2 border rounded-lg font-mono text-[11px]" />
            <button
              type="button"
              onClick={async () => {
                const res = await ApiService.post('/admin/vps/database/sql', { sql: sqlText });
                setSqlResult(res?.rows || res);
              }}
              className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold cursor-pointer"
            >
              Run Query
            </button>
            {sqlResult && <pre className="p-2 rounded bg-slate-950 text-slate-100 font-mono text-[10px] max-h-56 overflow-auto">{JSON.stringify(sqlResult, null, 2)}</pre>}
          </div>
        </div>
      )}

      {/* 10. USERS & SSH */}
      {tab === 'users_ssh' && usersData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="bg-white border rounded-xl p-4 space-y-2">
            <div className="font-bold text-sm">System Users</div>
            {(usersData.users || []).map((u: any) => (
              <div key={u.username} className="p-2 rounded border bg-slate-50 flex justify-between font-mono">
                <span><b>{u.username}</b> (UID {u.uid})</span>
                <span className="text-gray-500">{u.shell}</span>
              </div>
            ))}
          </div>
          <div className="bg-white border rounded-xl p-4 space-y-2">
            <div className="font-bold text-sm">Active SSH Sessions &amp; Recent Logins</div>
            <pre className="p-2 rounded bg-slate-950 text-emerald-300 font-mono text-[10px] max-h-36 overflow-auto">{usersData.activeSessions || 'No active sessions'}</pre>
            <pre className="p-2 rounded bg-slate-950 text-slate-200 font-mono text-[10px] max-h-40 overflow-auto">{usersData.loginHistory}</pre>
          </div>
        </div>
      )}

      {/* 11. LOGS CENTRE */}
      {tab === 'logs' && (
        <div className="bg-white border rounded-xl p-4 space-y-3 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'pm2', label: 'PM2 Backend' },
              { id: 'syslog', label: 'System Logs' },
              { id: 'auth', label: 'SSH / Auth' },
              { id: 'nginx_error', label: 'Nginx Error' },
              { id: 'nginx_access', label: 'Nginx Access' },
              { id: 'kernel', label: 'Kernel (dmesg)' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setLogSource(s.id)}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${logSource === s.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-gray-700'}`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <pre className="p-3 rounded-xl bg-slate-950 text-slate-100 font-mono text-[11px] max-h-[460px] overflow-auto whitespace-pre-wrap">{logContent}</pre>
        </div>
      )}

      {/* 12. CRON & BACKUPS */}
      {tab === 'cron_backups' && cronBackups && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="bg-white border rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm">VPS Backups (/root/vps-backups)</span>
              <button
                type="button"
                onClick={async () => {
                  const res = await ApiService.post('/admin/vps/backups/create', {});
                  toast.success(`Backup created: ${res?.file}`);
                  loadTabData('cron_backups');
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
              >
                + Create Backup Now
              </button>
            </div>
            <pre className="p-3 rounded bg-slate-950 text-slate-100 font-mono text-[11px] max-h-48 overflow-auto">{cronBackups.backupsRaw}</pre>
            <div className="font-bold text-sm pt-2">System Updates Available</div>
            <pre className="p-3 rounded bg-slate-950 text-amber-300 font-mono text-[10px] max-h-40 overflow-auto">{cronBackups.updatesRaw || 'System up to date'}</pre>
          </div>
          <div className="bg-white border rounded-xl p-4 space-y-2">
            <div className="font-bold text-sm">Scheduled Cron Jobs</div>
            <pre className="p-3 rounded bg-slate-950 text-slate-100 font-mono text-[11px] max-h-80 overflow-auto">{cronBackups.cronRaw || 'No user crontab entries'}</pre>
          </div>
        </div>
      )}

      {/* 13. AI SERVER ASSISTANT & ALERTS */}
      {tab === 'ai_alerts' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="bg-white border rounded-xl p-4 space-y-3">
            <div className="font-bold text-sm flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" /> AI Server Assistant &amp; Natural-Language Rule Builder
            </div>
            <textarea
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              className="w-full p-2.5 border rounded-lg"
            />
            <button
              type="button"
              onClick={async () => {
                const res = await ApiService.post('/admin/vps/ai-assistant', { prompt: aiPrompt });
                setAiResult(res);
                if (res?.createdRule) {
                  toast.success(`Created rule: ${res.createdRule.name}`);
                  loadTabData('ai_alerts');
                }
              }}
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" /> Analyze &amp; Create Rule
            </button>
            {aiResult && (
              <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 space-y-1.5">
                {(aiResult.diagnosis || []).map((line: string, i: number) => (
                  <div key={i} className="font-medium text-indigo-950">• {line}</div>
                ))}
                <div className="text-indigo-700 font-bold pt-1">{aiResult.recommendation}</div>
              </div>
            )}
          </div>

          <div className="bg-white border rounded-xl p-4 space-y-3">
            <div className="font-bold text-sm">Active Threshold Alert Rules ({alertsData.rules.length})</div>
            <div className="space-y-1.5">
              {alertsData.rules.map((r) => (
                <div key={r.id} className="p-2.5 rounded-lg border bg-slate-50 flex justify-between items-center">
                  <div>
                    <div className="font-bold">{r.name}</div>
                    <div className="text-[11px] text-gray-500">Metric: {r.metric} ≥ {r.threshold}% • Action: {r.action}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">Active</span>
                </div>
              ))}
            </div>
            <div className="font-bold text-sm pt-2">Triggered Alert Events ({alertsData.events.length})</div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {alertsData.events.map((ev) => (
                <div key={ev.id} className="p-2 rounded border bg-rose-50/50 flex justify-between items-center">
                  <span>{ev.message}</span>
                  {!ev.ack && (
                    <button
                      type="button"
                      onClick={async () => {
                        await ApiService.post(`/admin/vps/alerts/${ev.id}/ack`, {});
                        loadTabData('ai_alerts');
                      }}
                      className="px-2 py-0.5 rounded bg-white border font-bold cursor-pointer"
                    >
                      Ack
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 14. WEB CONSOLE / COMMAND PORTAL */}
      {tab === 'console' && (
        <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden shadow-lg text-xs">
          <div className="bg-slate-900 px-4 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-slate-200 font-bold">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span>VPS Web Console</span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 font-mono text-[11px]">{consoleCwd}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {['pm2 list', 'df -h', 'free -m', 'uptime', 'ss -tulnp', 'docker ps', 'nginx -t'].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void runConsoleCommand(q)}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-[10px] cursor-pointer"
                >
                  {q}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setConsoleEntries([])}
                className="px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold text-[10px] cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          <div
            onClick={() => consoleInputRef.current?.focus()}
            className="p-3 sm:p-4 font-mono text-[11px] sm:text-[12px] text-slate-100 h-[320px] sm:h-[440px] overflow-y-auto space-y-3 cursor-text"
          >
            {consoleEntries.length === 0 && (
              <div className="text-slate-500">
                Connected to {overview?.hostname || 'VPS'} ({consoleCwd}). Type any Linux command below or click a quick command above.
              </div>
            )}
            {consoleEntries.map((entry, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex items-center justify-between text-emerald-400">
                  <span>
                    <span className="text-sky-400">root@vps</span>:<span className="text-amber-300">{entry.cwd}</span># {entry.cmd}
                  </span>
                  <span className={`text-[10px] ${entry.exitCode === 0 ? 'text-slate-500' : 'text-rose-400'}`}>
                    exit {entry.exitCode} • {entry.ms}ms
                  </span>
                </div>
                {entry.stdout && (
                  <pre className="whitespace-pre-wrap text-slate-200 leading-relaxed">
                    {entry.stdout.replace(/\x1B\[[0-9;]*[A-Za-z]/g, '')}
                  </pre>
                )}
                {entry.stderr && (
                  <pre className="whitespace-pre-wrap text-rose-400 leading-relaxed">
                    {entry.stderr.replace(/\x1B\[[0-9;]*[A-Za-z]/g, '')}
                  </pre>
                )}
              </div>
            ))}
            <div ref={consoleEndRef} />
          </div>

          <div className="bg-slate-900 border-t border-slate-800 px-4 py-2.5 flex items-center gap-2 font-mono">
            <span className="text-emerald-400 font-bold shrink-0">root@vps:{consoleCwd}#</span>
            <input
              ref={consoleInputRef}
              autoFocus
              value={consoleInput}
              onChange={(e) => setConsoleInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void runConsoleCommand();
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  const nextIdx = Math.min(consoleHistory.length - 1, historyIdx + 1);
                  if (consoleHistory[nextIdx]) {
                    setHistoryIdx(nextIdx);
                    setConsoleInput(consoleHistory[nextIdx]);
                  }
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  const nextIdx = historyIdx - 1;
                  if (nextIdx < 0) {
                    setHistoryIdx(-1);
                    setConsoleInput('');
                  } else if (consoleHistory[nextIdx]) {
                    setHistoryIdx(nextIdx);
                    setConsoleInput(consoleHistory[nextIdx]);
                  }
                } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
                  e.preventDefault();
                  setConsoleEntries([]);
                }
              }}
              placeholder="Enter command (e.g. pm2 logs vps-backend --lines 30 --nostream)"
              className="flex-1 bg-transparent text-slate-100 focus:outline-none text-xs"
            />
            <button
              type="button"
              disabled={consoleRunning}
              onClick={() => void runConsoleCommand()}
              className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer disabled:opacity-50"
            >
              {consoleRunning ? 'Running...' : 'Run'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
