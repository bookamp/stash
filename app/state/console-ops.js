import { FileSystem, Packages, Platform } from '@ps5-react/core';
import { httpJson } from './ps5upload-client.js';
import { stateRoot } from './settings.js';

const SHADOWMOUNT_URL = 'http://127.0.0.1:10101/api/v1';
const TITLE_ID_RE = /^[A-Z]{4}\d{5}$/;
const IMAGE_EXTS = new Set(['.ffpfsc', '.ffpkg', '.ffpfs', '.exfat']);

async function shadowPost(route, body = {}) {
  return httpJson(`${SHADOWMOUNT_URL}/${route}`, {
    method: 'POST',
    body,
    timeoutMs: 10000,
  });
}

function extractStorageList(storageRes) {
  if (Array.isArray(storageRes?.destinations) && storageRes.destinations.length) {
    return storageRes.destinations;
  }
  return Array.isArray(storageRes?.storage) ? storageRes.storage : [];
}

export async function probeShadowMount() {
  if (Platform.OS !== 'ps5') return { available: false, games: [], storage: [] };
  try {
    await shadowPost('version');
    const [gamesRes, storageRes] = await Promise.all([
      shadowPost('games').catch(() => ({ games: [] })),
      shadowPost('storage').catch(() => ({})),
    ]);
    return {
      available: true,
      games: Array.isArray(gamesRes?.games) ? gamesRes.games : [],
      storage: extractStorageList(storageRes),
    };
  } catch {
    return { available: false, games: [], storage: [] };
  }
}

export async function refreshStorageDrives() {
  if (Platform.OS !== 'ps5') return [];
  try {
    const storageRes = await shadowPost('storage');
    return extractStorageList(storageRes);
  } catch {
    return [];
  }
}

export async function fetchInstalledSnapshot({ ps5uploadUrl, ps5Addr }) {
  const [smGamesRes, upTitles] = await Promise.all([
    Platform.OS === 'ps5'
      ? shadowPost('games')
          .then((res) => ({ ok: true, games: Array.isArray(res?.games) ? res.games : [] }))
          .catch(() => ({ ok: false, games: [] }))
      : Promise.resolve({ ok: false, games: [] }),
    fetchPs5UploadInstalled(ps5uploadUrl, ps5Addr),
  ]);
  return {
    available: smGamesRes.ok,
    games: smGamesRes.games,
    upTitles,
  };
}

export async function fetchPs5UploadInstalled(ps5uploadUrl, ps5Addr) {
  if (!ps5uploadUrl) return [];
  try {
    const qs = ps5Addr ? `?addr=${encodeURIComponent(ps5Addr)}` : '';
    const res = await httpJson(`${ps5uploadUrl}/api/ps5/apps/installed${qs}`, { timeoutMs: 8000 });
    return Array.isArray(res?.titles) ? res.titles : [];
  } catch {
    return [];
  }
}

export function buildInstalledIconUrls({ titleId, ps5uploadUrl, ps5Addr }) {
  const id = String(titleId || '').toUpperCase();
  if (!TITLE_ID_RE.test(id)) return [];
  const out = [];
  if (ps5uploadUrl) {
    const qs = ps5Addr
      ? `addr=${encodeURIComponent(ps5Addr)}&title_id=${encodeURIComponent(id)}`
      : `title_id=${encodeURIComponent(id)}`;
    out.push(`${ps5uploadUrl}/api/ps5/app-icon?${qs}`);
  }
  out.push(`${SHADOWMOUNT_URL}/games/icon?title_id=${encodeURIComponent(id)}&size=thumb`);
  return out;
}

export function readInstalledMap(shadowGames = [], ps5uploadTitles = []) {
  const map = new Map();

  for (const g of shadowGames) {
    const id = String(g?.title_id || g?.titleId || '').toUpperCase();
    if (!TITLE_ID_RE.test(id)) continue;
    map.set(id, {
      titleId: id,
      title: g.title_name || g.title || id,
      version: g.version || '',
      mounted: Boolean(g.mounted),
      imageBacked: Boolean(g.image_backed),
      sourcePath: g.path || g.source_path || '',
      managedBy: 'shadowmount',
    });
  }

  for (const t of ps5uploadTitles) {
    const id = String(t?.title_id || t?.titleId || '').toUpperCase();
    if (!TITLE_ID_RE.test(id)) continue;
    const existing = map.get(id) || {
      titleId: id,
      title: t.title_name || t.title || id,
      version: '',
      mounted: false,
      imageBacked: Boolean(t.image_backed),
      sourcePath: t.source || '',
      managedBy: t.image_backed ? 'shadowmount' : 'sony',
    };
    if ((!existing.title || existing.title === id) && (t.title_name || t.title)) {
      existing.title = String(t.title_name || t.title);
    }
    if (!existing.sourcePath && t.source) existing.sourcePath = String(t.source);
    if (t.image_backed) existing.imageBacked = true;
    map.set(id, existing);
  }

  if (Platform.OS === 'ps5') {
    try {
      for (const entry of FileSystem.readDir('/user/appmeta')) {
        if (!TITLE_ID_RE.test(entry.name)) continue;
        const id = entry.name.toUpperCase();
        const existing = map.get(id) || {
          titleId: id,
          title: id,
          version: '',
          mounted: false,
          imageBacked: false,
          sourcePath: '',
          managedBy: 'sony',
        };
        try {
          const paramPath = `/user/appmeta/${id}/param.json`;
          if (FileSystem.exists(paramPath)) {
            const p = JSON.parse(FileSystem.readFile(paramPath));
            if (p?.contentVersion) existing.version = String(p.contentVersion);
            const localized = p?.localizedParameters?.['en-US']?.titleName || p?.titleName;
            if (localized) existing.title = String(localized);
          }
        } catch {}
        map.set(id, existing);
      }
    } catch {}
  }

  return map;
}

export function findSavePaths(titleId) {
  if (Platform.OS !== 'ps5' || !TITLE_ID_RE.test(titleId || '')) {
    return { profiles: [], paths: [] };
  }
  const cleanId = String(titleId).toUpperCase();
  const profiles = new Set();
  const paths = [];
  const subdirs = [
    'savedata_prospero',
    'savedata',
    'savedata_prospero_meta/user',
    'savedata_prospero_meta',
    'savedata_meta',
  ];

  try {
    for (const userDir of FileSystem.readDir('/user/home')) {
      if (!userDir?.isDirectory || userDir.name.startsWith('.')) continue;
      const uid = userDir.name;
      for (const sub of subdirs) {
        const candidate = `/user/home/${uid}/${sub}/${cleanId}`;
        if (FileSystem.exists(candidate)) {
          paths.push(candidate);
          profiles.add(uid);
        }
      }
    }
  } catch {}

  return { profiles: [...profiles], paths };
}

const MIN_REAL_DRIVE_BYTES = 64 * 1024 * 1024;

function driveLabelFor(root, customName) {
  if (customName) return customName;
  if (root === '/data') return 'Internal Storage (/data)';
  if (root.startsWith('/mnt/ext')) return `M.2 / Extended (${root})`;
  if (root.startsWith('/mnt/usb')) return `USB Drive (${root})`;
  return root;
}

export function requiredInstallBytes(item) {
  if (!item) return 0;
  const pkgSize = Number(item.size) || 0;
  if (IMAGE_EXTS.has(item.ext)) return pkgSize;
  return Math.max(pkgSize, Number(item.unpackedSize) || 0);
}

export function listInstallDrives(shadowStorage = []) {
  const drives = [];
  const seen = new Set();

  const addDrive = (root, label, freeBytes, totalBytes, isInternal) => {
    const clean = String(root || '').replace(/\/+$/, '');
    if (!clean || seen.has(clean)) return;
    if (totalBytes > 0 && totalBytes < MIN_REAL_DRIVE_BYTES) return;
    seen.add(clean);
    drives.push({
      root: clean,
      label: driveLabelFor(clean, label),
      freeBytes: Number(freeBytes) || 0,
      totalBytes: Number(totalBytes) || 0,
      isInternal: Boolean(isInternal || clean === '/data'),
    });
  };

  for (const s of shadowStorage) {
    if (!s || s.read_only) continue;
    const rawRoot = s.mount_point || s.root || (s.path ? String(s.path).replace(/\/homebrew\/?$/, '') : '');
    const cleanRoot = String(rawRoot || '').replace(/\/+$/, '');
    if (!cleanRoot || cleanRoot === '/' || cleanRoot === '/mnt' || cleanRoot === '/system') continue;
    addDrive(
      cleanRoot,
      s.name || s.label,
      s.available_bytes ?? s.free_bytes ?? s.free,
      s.total_bytes ?? s.total,
      cleanRoot === '/data',
    );
  }

  if (Platform.OS === 'ps5') {
    const mountedPaths = new Set();
    try {
      for (const m of FileSystem.mounts() || []) {
        const mp = String(m?.path || '').replace(/\/+$/, '');
        if (mp) mountedPaths.add(mp);
      }
    } catch {}

    const candidates = ['/data', '/mnt/ext0', '/mnt/ext1', '/mnt/usb0', '/mnt/usb1', '/mnt/usb2', '/mnt/usb3'];
    for (const path of candidates) {
      if (seen.has(path) || !FileSystem.exists(path)) continue;
      if (path !== '/data' && mountedPaths.size > 0 && !mountedPaths.has(path)) continue;
      try {
        const usage = FileSystem.diskUsage(path);
        if (!usage || usage.total < MIN_REAL_DRIVE_BYTES) continue;
        addDrive(path, '', usage.free, usage.total, path === '/data');
      } catch {}
    }
  }

  if (!drives.length) {
    addDrive('/data', 'Internal Storage (/data)', 0, 0, true);
  }

  drives.sort((a, b) => Number(b.isInternal) - Number(a.isInternal) || a.root.localeCompare(b.root));
  return drives;
}

export function sameInstalledMap(a, b) {
  if (a === b) return true;
  if (!a || !b || a.size !== b.size) return false;
  for (const [k, av] of a.entries()) {
    const bv = b.get(k);
    if (!bv || av.version !== bv.version || av.title !== bv.title || av.imageBacked !== bv.imageBacked) {
      return false;
    }
  }
  return true;
}

export function loadActiveJobs() {
  try {
    const path = `${stateRoot()}/active-jobs.json`;
    if (!FileSystem.exists(path)) return [];
    const parsed = JSON.parse(FileSystem.readFile(path));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveActiveJobs(jobs) {
  try {
    const dir = stateRoot();
    if (!FileSystem.exists(dir)) FileSystem.mkdir(dir, { recursive: true });
    const path = `${dir}/active-jobs.json`;
    const clean = (jobs || []).filter((j) => j && !j.done && !j.error);
    const tmp = `${path}.tmp`;
    FileSystem.writeFile(tmp, JSON.stringify(clean), { sync: true });
    FileSystem.rename(tmp, path);
  } catch {}
}

export async function startBackgroundInstall({ item, driveRoot, ps5uploadUrl, ps5Addr }) {
  const isImage = IMAGE_EXTS.has(item.ext);
  const key = item.key || item.path;

  if (isImage) {
    const destDir = `${driveRoot}/homebrew`;
    const destPath = `${destDir}/${item.filename}`;
    if (Platform.OS === 'ps5' && !FileSystem.exists(destDir)) {
      FileSystem.mkdir(destDir, { recursive: true });
    }
    const started = await httpJson(`${ps5uploadUrl}/api/transfer/file`, {
      method: 'POST',
      body: {
        addr: ps5Addr,
        src: item.path,
        dest: destPath,
      },
      timeoutMs: 15000,
    });
    const jobId = started?.job_id;
    if (!jobId) throw new Error('ps5upload did not return a transfer job_id.');
    return {
      key,
      kind: 'image',
      jobId,
      opId: '',
      titleId: item.titleId,
      contentId: item.contentId || '',
      title: item.title,
      path: item.path,
      filename: item.filename,
      size: Number(item.size) || 0,
      destDir,
      destPath,
      phase: 'transfer',
      label: 'Sending',
      percent: 1,
      message: `Transferring to ${destDir}...`,
      error: '',
      done: false,
      startedAt: Date.now(),
    };
  }

  const opId = `stash-${Date.now()}-${Math.floor(Math.random() * 9999)}`;
  try {
    await httpJson(`${ps5uploadUrl}/api/pkg/install-parts`, {
      method: 'POST',
      body: {
        addr: ps5Addr,
        path: item.path,
        op_id: opId,
      },
      timeoutMs: 15000,
    });
    return {
      key,
      kind: 'pkg',
      jobId: '',
      opId,
      titleId: item.titleId,
      contentId: item.contentId || '',
      title: item.title,
      path: item.path,
      filename: item.filename,
      size: Number(item.size) || 0,
      destDir: 'PS5 System Queue',
      destPath: '',
      phase: 'install',
      label: 'Installing',
      percent: 8,
      message: 'Installing via PS5 system queue...',
      error: '',
      done: false,
      startedAt: Date.now(),
    };
  } catch {
    // Fallback if ps5upload PKG parts streaming fails: transfer PKG to /data/packages then install
    const destDir = '/data/packages';
    const destPath = `${destDir}/${item.filename}`;
    if (Platform.OS === 'ps5' && !FileSystem.exists(destDir)) {
      FileSystem.mkdir(destDir, { recursive: true });
    }
    const started = await httpJson(`${ps5uploadUrl}/api/transfer/file`, {
      method: 'POST',
      body: { addr: ps5Addr, src: item.path, dest: destPath },
      timeoutMs: 15000,
    });
    const jobId = started?.job_id;
    if (!jobId) throw new Error('ps5upload did not return a transfer job_id.');
    return {
      key,
      kind: 'pkg-transfer',
      jobId,
      opId: '',
      titleId: item.titleId,
      contentId: item.contentId || '',
      title: item.title,
      path: item.path,
      filename: item.filename,
      size: Number(item.size) || 0,
      destDir,
      destPath,
      phase: 'transfer',
      label: 'Sending',
      percent: 1,
      message: `Transferring PKG to ${destDir}...`,
      error: '',
      done: false,
      startedAt: Date.now(),
    };
  }
}

export async function pollActiveJobs({ ps5uploadUrl, ps5Addr, jobs }) {
  if (!jobs || !jobs.length) return [];
  const hasImageOrTransfer = jobs.some((j) => j.kind === 'image' || j.kind === 'pkg-transfer');
  const hasPkg = jobs.some((j) => j.kind === 'pkg');

  const [act, consoleTasksRes] = await Promise.all([
    hasImageOrTransfer ? httpJson(`${ps5uploadUrl}/api/activity`, { timeoutMs: 8000 }).catch(() => null) : Promise.resolve(null),
    hasPkg
      ? httpJson(`${ps5uploadUrl}/api/ps5/console-tasks?addr=${encodeURIComponent(ps5Addr)}`, { timeoutMs: 8000 }).catch(() => null)
      : Promise.resolve(null),
  ]);

  const activeList = Array.isArray(act?.active) ? act.active : [];
  const finishedList = Array.isArray(act?.finished) ? act.finished : [];
  const tasksList = Array.isArray(consoleTasksRes?.tasks) ? consoleTasksRes.tasks : [];

  const nextJobs = [];
  let scanTriggered = false;

  for (const job of jobs) {
    if (job.done || job.error) continue;

    if (job.kind === 'image' || job.kind === 'pkg-transfer') {
      if (!act) {
        nextJobs.push(job);
        continue;
      }
      const active = activeList.find((j) => j.id === job.jobId);
      if (active) {
        const sent = Number(active.bytes_done ?? active.bytes_sent ?? 0);
        const total = Number(active.bytes_total ?? active.total_bytes ?? job.size ?? 0);
        const pct = total > 0 ? Math.max(1, Math.min(98, Math.round((sent / total) * 100))) : Math.max(1, job.percent || 1);
        nextJobs.push({
          ...job,
          phase: 'transfer',
          label: 'Sending',
          percent: pct,
          message: `Transferring to ${job.destDir}... ${pct}%`,
        });
        continue;
      }

      const finished = finishedList.find((j) => j.id === job.jobId);
      if (finished) {
        if (finished.cancelled) {
          nextJobs.push({ ...job, done: true, error: 'Transfer cancelled.' });
          continue;
        }
        if (finished.ok === false || finished.error) {
          const msg = String(finished.error || 'Transfer failed in ps5upload.');
          const friendly = /helper_not_ava1/i.test(msg)
            ? 'ps5upload helper is not running on PS5 (start elfldr on port 9021 or send helper).'
            : msg;
          nextJobs.push({ ...job, done: true, error: friendly });
          continue;
        }

        if (job.kind === 'image') {
          if (!scanTriggered) {
            scanTriggered = true;
            await shadowPost('scan').catch(() => {});
          }
          nextJobs.push({
            ...job,
            phase: 'done',
            label: 'Installed',
            percent: 100,
            message: `Installed to ${job.destPath}`,
            done: true,
          });
          continue;
        }

        // Fallback pkg-transfer completed: install from local path cleanly
        try {
          const task = Packages.install({
            path: job.destPath,
            name: job.title || job.filename,
          });
          await task.done;
          if (Platform.OS === 'ps5' && FileSystem.exists(job.destPath)) {
            await FileSystem.removeAsync(job.destPath).catch(() => {});
          }
          nextJobs.push({
            ...job,
            phase: 'done',
            label: 'Installed',
            percent: 100,
            message: `Installed ${job.title}`,
            done: true,
          });
        } catch (err) {
          nextJobs.push({ ...job, done: true, error: err.message });
        }
        continue;
      }

      // Expired from activity list after a fresh server restart
      if (Date.now() - (job.startedAt || 0) > 10000) {
        nextJobs.push({ ...job, done: true, percent: 100, message: 'Transfer finished.' });
      } else {
        nextJobs.push(job);
      }
      continue;
    }

    if (job.kind === 'pkg') {
      if (!consoleTasksRes) {
        nextJobs.push(job);
        continue;
      }
      const matched = tasksList.find(
        (t) =>
          t.id === job.opId ||
          (job.titleId && String(t.title_id || '').toUpperCase() === job.titleId),
      );
      if (matched) {
        const pct = Number(matched.percent ?? matched.progress ?? job.percent ?? 15);
        nextJobs.push({
          ...job,
          phase: 'install',
          label: 'Installing',
          percent: Math.max(5, Math.min(99, Math.round(pct))),
          message: matched.status || `Installing PKG... ${Math.round(pct)}%`,
        });
      } else if (Date.now() - (job.startedAt || 0) > 5000) {
        nextJobs.push({
          ...job,
          phase: 'done',
          label: 'Installed',
          percent: 100,
          message: `Installed ${job.title}`,
          done: true,
        });
      } else {
        nextJobs.push(job);
      }
    }
  }

  return nextJobs;
}

export async function cancelBackgroundInstall({ job, ps5uploadUrl, ps5Addr }) {
  if (!job) return;
  if (job.kind === 'pkg') {
    if (job.opId) {
      await httpJson(`${ps5uploadUrl}/api/ps5/console-tasks/cancel`, {
        method: 'POST',
        body: { addr: ps5Addr, id: job.opId },
        timeoutMs: 10000,
      }).catch(() => {});
    }
    await httpJson(`${ps5uploadUrl}/api/ps5/install/cancel`, {
      method: 'POST',
      body: { addr: ps5Addr, content_id: job.contentId || '' },
      timeoutMs: 10000,
    }).catch(() => {});
    return;
  }

  if (job.jobId) {
    await httpJson(`${ps5uploadUrl}/api/jobs/${encodeURIComponent(job.jobId)}/cancel`, {
      method: 'POST',
      body: {},
      timeoutMs: 10000,
    }).catch(() => {});
  }

  if (job.destPath) {
    if (Platform.OS === 'ps5' && FileSystem.exists(job.destPath)) {
      await FileSystem.removeAsync(job.destPath).catch(() => {});
    } else {
      await httpJson(`${ps5uploadUrl}/api/ps5/fs/delete`, {
        method: 'POST',
        body: { addr: ps5Addr, path: job.destPath },
        timeoutMs: 10000,
      }).catch(() => {});
    }
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function isTitleStillPresent(cleanId, ps5uploadUrl, ps5Addr) {
  if (Platform.OS === 'ps5') {
    try {
      if (FileSystem.exists(`/user/appmeta/${cleanId}`)) return true;
    } catch {}
  }
  const [smInfo, upTitles] = await Promise.all([
    Platform.OS === 'ps5' ? shadowPost('games/info', { title_id: cleanId }).catch(() => null) : Promise.resolve(null),
    fetchPs5UploadInstalled(ps5uploadUrl, ps5Addr).catch(() => []),
  ]);
  if (smInfo && smInfo.installed === true) return true;
  if (Array.isArray(upTitles) && upTitles.some((t) => String(t?.title_id || t?.titleId || '').toUpperCase() === cleanId)) {
    return true;
  }
  return false;
}

export async function uninstallFromConsole({ titleId, deleteSaves, ps5uploadUrl, ps5Addr, onProgress }) {
  const cleanId = String(titleId || '').toUpperCase();
  if (!TITLE_ID_RE.test(cleanId)) throw new Error(`Invalid title ID: ${titleId}`);

  onProgress?.(`Uninstalling ${cleanId}...`);

  let sourcePath = '';
  let info = null;
  let shadowUninstallErr = null;

  try {
    info = await shadowPost('games/info', { title_id: cleanId });
    if (info?.path) sourcePath = String(info.path);
  } catch {}

  if (!sourcePath) {
    try {
      const gamesRes = await shadowPost('games');
      const hit = (gamesRes?.games || []).find((g) => String(g?.title_id || '').toUpperCase() === cleanId);
      if (hit) {
        info = hit;
        if (hit.path) sourcePath = String(hit.path);
      }
    } catch {}
  }

  // Step 1: Unregister via ShadowMount+ BEFORE deleting the source image (avoiding immediate scan 409 lock)
  if (info) {
    try {
      onProgress?.(`Unregistering ${cleanId} from PS5...`);
      await shadowPost('games/uninstall', { title_id: cleanId });
      await sleep(350);
    } catch (err) {
      shadowUninstallErr = err;
    }
  }

  // Step 2: Remove ShadowMount+ registration and backing image file so the 15s scanner won't re-mount it
  if (info?.image_backed || sourcePath) {
    onProgress?.(`Removing PS5 image source for ${cleanId}...`);
    try {
      const delRes = await shadowPost('games/delete', { title_id: cleanId, confirm: true });
      if (delRes?.job_id && delRes?.active) {
        for (let i = 0; i < 30; i++) {
          await sleep(350);
          const st = await shadowPost('games/storage/status', { job_id: delRes.job_id }).catch(() => null);
          if (!st || !st.active) break;
        }
      }
    } catch {}
  }

  if (sourcePath) {
    if (Platform.OS === 'ps5' && FileSystem.exists(sourcePath)) {
      await FileSystem.removeAsync(sourcePath).catch(() => {});
    } else {
      await httpJson(`${ps5uploadUrl}/api/ps5/fs/delete`, {
        method: 'POST',
        body: { addr: ps5Addr, path: sourcePath },
        timeoutMs: 10000,
      }).catch(() => {});
    }
  }

  // Step 3: Verify console AppDB removal and fall back to ps5upload's Sony AppDB unregister if still present
  let stillInstalled = await isTitleStillPresent(cleanId, ps5uploadUrl, ps5Addr);
  if (stillInstalled || shadowUninstallErr || !info) {
    onProgress?.(`Verifying PS5 system unregistration for ${cleanId}...`);
    let deleteSource;
    if (!sourcePath) {
      try {
        const srcInfo = await httpJson(
          `${ps5uploadUrl}/api/ps5/app/uninstall-source?addr=${encodeURIComponent(ps5Addr)}&title_id=${encodeURIComponent(cleanId)}`,
          { timeoutMs: 8000 },
        );
        if (srcInfo?.offer && srcInfo?.path) deleteSource = srcInfo.path;
      } catch {}
    }

    if (stillInstalled || !info) {
      await httpJson(`${ps5uploadUrl}/api/ps5/app/unregister`, {
        method: 'POST',
        body: {
          addr: ps5Addr,
          title_id: cleanId,
          ...(deleteSource ? { delete_source: deleteSource } : {}),
        },
        timeoutMs: 30000,
      });
      await sleep(500);
      stillInstalled = await isTitleStillPresent(cleanId, ps5uploadUrl, ps5Addr);
    }
  }

  if (stillInstalled) {
    throw new Error(`Uninstall did not clear ${cleanId} from the PS5 system database.`);
  }

  if (deleteSaves) {
    onProgress?.(`Deleting saves for ${cleanId} across all profiles...`);
    const { paths } = findSavePaths(cleanId);
    for (const p of paths) {
      try {
        await FileSystem.removeAsync(p);
      } catch {
        await httpJson(`${ps5uploadUrl}/api/ps5/fs/delete`, {
          method: 'POST',
          body: { addr: ps5Addr, path: p },
          timeoutMs: 15000,
        }).catch(() => {});
      }
    }
  }
}
