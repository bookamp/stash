import { FileSystem, Http } from '@ps5-react/core';
import { normalizeScanDirs, stateRoot } from './settings.js';

const PACKAGE_EXTS = ['.ffpfsc', '.ffpkg', '.ffpfs', '.exfat', '.pkg', '.fpkg'];
const TITLE_RE = /\b((?:PPSA|CUSA)\d{5})\b/i;
const SKIP_DIR_NAMES = new Set([
  'sce_sys',
  'sce_module',
  'savedata',
  'savedata_prospero',
  'savedata_meta',
  'savedata_prospero_meta',
  'binaries',
  'movies',
  '__pycache__',
]);

export function isPackagedExt(name) {
  const lower = String(name || '').toLowerCase();
  return PACKAGE_EXTS.find((ext) => lower.endsWith(ext)) || null;
}

export function extractTitleId(text) {
  const m = TITLE_RE.exec(String(text || ''));
  return m ? m[1].toUpperCase() : '';
}

export function formatBytes(n) {
  if (!n || n <= 0) return '-';
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  let idx = 0;
  let v = Number(n);
  while (v >= 1024 && idx < units.length - 1) {
    v /= 1024;
    idx++;
  }
  return `${v.toFixed(idx >= 2 ? 1 : 0)} ${units[idx]}`;
}

export async function httpJson(url, { method = 'GET', body, timeoutMs = 15000 } = {}) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const resp = await Http.request(url, {
      method,
      maxBytes: 2 * 1024 * 1024,
      headers: body !== undefined ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(controller ? { signal: controller.signal } : {}),
    });
    const text = await resp.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {}
    if (!resp.ok) {
      throw new Error(json?.error || `HTTP ${resp.status}`);
    }
    return json;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function loadCache() {
  try {
    const path = `${stateRoot()}/library-cache.json`;
    if (!FileSystem.exists(path)) return {};
    const data = JSON.parse(FileSystem.readFile(path));
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

function saveCache(cache) {
  try {
    const dir = stateRoot();
    if (!FileSystem.exists(dir)) FileSystem.mkdir(dir, { recursive: true });
    const path = `${dir}/library-cache.json`;
    const tmp = `${path}.tmp`;
    FileSystem.writeFile(tmp, JSON.stringify(cache), { sync: true });
    FileSystem.rename(tmp, path);
  } catch {}
}

export async function testConnection(baseUrl) {
  const [ver, roots] = await Promise.all([
    httpJson(`${baseUrl}/api/version`, { timeoutMs: 6000 }),
    httpJson(`${baseUrl}/api/local/storage-roots`, { timeoutMs: 6000 }),
  ]);
  return {
    version: ver?.version || 'unknown',
    defaultConsole: ver?.default_console || '',
    roots: Array.isArray(roots) ? roots : [],
  };
}

export async function fetchStorageRoots(baseUrl) {
  const roots = await httpJson(`${baseUrl}/api/local/storage-roots`, { timeoutMs: 8000 });
  return Array.isArray(roots) ? roots : [];
}

export async function listDirSafe(baseUrl, path) {
  try {
    const items = await httpJson(`${baseUrl}/api/local/list-dir?path=${encodeURIComponent(path)}`, { timeoutMs: 10000 });
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

export async function listSubfolders(baseUrl, path) {
  const entries = await listDirSafe(baseUrl, path);
  const dirs = [];
  let packageCount = 0;
  for (const entry of entries) {
    if (!entry || !entry.name || entry.name.startsWith('.')) continue;
    if (entry.is_dir) {
      if (SKIP_DIR_NAMES.has(entry.name.toLowerCase())) continue;
      dirs.push({ name: entry.name, path: entry.path });
    } else if (isPackagedExt(entry.name)) {
      packageCount += 1;
    }
  }
  dirs.sort((a, b) => a.name.localeCompare(b.name));
  return { dirs, packageCount };
}

function overdriveBaseUrl(ps5uploadUrl) {
  const clean = String(ps5uploadUrl || '').trim().replace(/\/+$/, '');
  const m = /^(https?:\/\/[^:/]+)(?::\d+)?$/i.exec(clean);
  if (!m) return '';
  return `${m[1]}:3081`;
}

function isPathUnderScanDirs(filePath, normalizedDirs) {
  for (const dir of normalizedDirs) {
    const base = dir.path.replace(/\/+$/, '');
    if (!base) continue;
    if (dir.recursive) {
      if (filePath.startsWith(`${base}/`)) return true;
    } else {
      const idx = filePath.lastIndexOf('/');
      if (idx > 0 && filePath.slice(0, idx) === base) return true;
    }
  }
  return false;
}

export function loadCachedLibrary(scanDirs) {
  const normalizedDirs = normalizeScanDirs(scanDirs);
  const cache = loadCache();
  const items = [];
  for (const [filePath, meta] of Object.entries(cache)) {
    if (!meta || !meta.titleId || !isPathUnderScanDirs(filePath, normalizedDirs)) continue;
    const ext = isPackagedExt(filePath);
    if (!ext) continue;
    const slash = filePath.lastIndexOf('/');
    const filename = slash >= 0 ? filePath.slice(slash + 1) : filePath;
    items.push({
      path: filePath,
      filename,
      ext,
      format: ext.slice(1).toUpperCase(),
      ...meta,
    });
  }
  items.sort((a, b) => a.title.localeCompare(b.title) || a.filename.localeCompare(b.filename));
  return items;
}

async function fetchCoverMetadata(baseUrl, titleId) {
  const coverUrls = [];
  let heroUrl = '';
  if (!titleId || titleId === 'UNKNOWN') return { coverUrls, heroUrl };

  const odBase = overdriveBaseUrl(baseUrl);
  if (odBase) {
    try {
      const game = await httpJson(`${odBase}/api/games/${encodeURIComponent(titleId)}`, { timeoutMs: 1400 });
      if (game?.cover) coverUrls.push(String(game.cover));
      if (Array.isArray(game?.coverFallbacks)) {
        for (const u of game.coverFallbacks) {
          if (typeof u === 'string' && u) coverUrls.push(u);
        }
      }
      if (game?.hero) heroUrl = String(game.hero);
      if (coverUrls.length) {
        return { coverUrls: [...new Set(coverUrls)], heroUrl };
      }
    } catch {}
  }

  const host = titleId.startsWith('CUSA') ? 'orbispatches.com' : 'prosperopatches.com';
  try {
    const res = await httpJson(`${baseUrl}/api/title-meta/fetch`, {
      method: 'POST',
      body: { url: `https://${host}/${titleId}` },
      timeoutMs: 3500,
    });
    const html = String(res?.html || '');
    const m = /https:\/\/cdn\.(?:prosperopatches|orbispatches)\.com\/titles\/[^"'\s<>]+icon0\.(?:webp|png|jpg)/i.exec(html);
    if (m) coverUrls.push(m[0]);
    const m2 = /https:\/\/image\.api\.playstation\.com\/[^"'\s<>]+/i.exec(html);
    if (m2) coverUrls.push(m2[0]);
  } catch {}

  return { coverUrls: [...new Set(coverUrls)], heroUrl };
}

export async function scanLibrary({ ps5uploadUrl, scanDirs, forceRefresh = false, onProgress }) {
  const cache = forceRefresh ? {} : loadCache();
  const normalizedDirs = normalizeScanDirs(scanDirs);
  const visitedDirs = new Set();
  const foundFiles = [];
  const seenPaths = new Set();

  const queue = normalizedDirs.map((d) => ({ path: d.path, recursive: d.recursive !== false }));
  while (queue.length) {
    const itemDir = queue.shift();
    const dir = itemDir?.path;
    if (!dir || visitedDirs.has(dir)) continue;
    visitedDirs.add(dir);
    onProgress?.(`Scanning ${dir}...`);

    const entries = await listDirSafe(ps5uploadUrl, dir);
    for (const entry of entries) {
      if (!entry || !entry.name || entry.name.startsWith('.')) continue;
      if (entry.is_dir) {
        if (itemDir.recursive && !SKIP_DIR_NAMES.has(entry.name.toLowerCase())) {
          queue.push({ path: entry.path, recursive: true });
        }
        continue;
      }
      const ext = isPackagedExt(entry.name);
      if (!ext) continue;
      if (seenPaths.has(entry.path)) continue;
      seenPaths.add(entry.path);
      foundFiles.push({
        path: entry.path,
        filename: entry.name,
        ext,
        format: ext.slice(1).toUpperCase(),
        size: Number(entry.size) || 0,
        mtime: Number(entry.mtime) || 0,
      });
    }
  }

  const results = new Array(foundFiles.length);
  let nextIdx = 0;
  let completed = 0;

  async function processFile(idx) {
    const file = foundFiles[idx];
    const cached = cache[file.path];
    const metaValid = Boolean(cached && cached.size === file.size && cached.mtime === file.mtime && cached.titleId);
    const hasCovers = Array.isArray(cached?.coverUrls) && cached.coverUrls.length > 0;
    const coverDone = Boolean(cached?.coverChecked || hasCovers);

    if (!forceRefresh && metaValid && coverDone) {
      results[idx] = { ...file, ...cached };
      completed += 1;
      return;
    }

    onProgress?.(`Inspecting ${completed + 1}/${foundFiles.length}: ${file.filename}`);
    let title = cached?.title || file.filename.replace(/\.[^.]+$/, '');
    let contentId = cached?.contentId || '';
    let titleId = cached?.titleId && cached.titleId !== 'UNKNOWN'
      ? cached.titleId
      : extractTitleId(file.path) || extractTitleId(file.filename);
    let requiredFirmware = cached?.requiredFirmware || '';
    let bytes = cached?.unpackedSize || file.size;

    if (!metaValid || forceRefresh) {
      try {
        const info = await httpJson(`${ps5uploadUrl}/api/fpkg/inspect`, {
          method: 'POST',
          body: { source: file.path },
          timeoutMs: 12000,
        });
        if (info?.title) title = String(info.title).trim();
        if (info?.content_id) {
          contentId = String(info.content_id).trim();
          titleId = extractTitleId(contentId) || titleId;
        }
        if (info?.required_firmware) requiredFirmware = String(info.required_firmware);
        if (Number(info?.bytes) > 0) bytes = Number(info.bytes);
      } catch {}
    }

    let coverUrls = Array.isArray(cached?.coverUrls) ? [...cached.coverUrls] : [];
    let heroUrl = cached?.heroUrl || '';
    if ((!coverUrls.length || (!cached?.coverChecked && !heroUrl)) && titleId && titleId !== 'UNKNOWN') {
      const fetched = await fetchCoverMetadata(ps5uploadUrl, titleId);
      coverUrls = [...new Set([...coverUrls, ...fetched.coverUrls])];
      if (!heroUrl && fetched.heroUrl) heroUrl = fetched.heroUrl;
    }

    const meta = {
      title,
      titleId: titleId || 'UNKNOWN',
      contentId,
      requiredFirmware,
      size: file.size || bytes,
      unpackedSize: bytes || file.size,
      mtime: file.mtime,
      coverUrl: coverUrls[0] || '',
      coverUrls,
      heroUrl,
      coverChecked: true,
      platform: (titleId || '').startsWith('CUSA') ? 'ps4' : 'ps5',
    };
    cache[file.path] = meta;
    results[idx] = { ...file, ...meta };
    completed += 1;
  }

  const workerCount = Math.min(4, Math.max(1, foundFiles.length));
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIdx < foundFiles.length) {
        const idx = nextIdx++;
        await processFile(idx);
      }
    }),
  );

  saveCache(cache);

  results.sort((a, b) => a.title.localeCompare(b.title) || a.filename.localeCompare(b.filename));
  return results;
}
