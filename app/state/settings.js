import { FileSystem, Platform } from '@ps5-react/core';

export const TITLE_ID = 'PPSA99782';

export const DEFAULT_SETTINGS = {
  ps5uploadUrl: 'http://192.168.1.233:19113',
  ps5Addr: '',
  scanDirs: [],
};

export function normalizeScanDirs(rawList) {
  if (!Array.isArray(rawList) || !rawList.length) return [];
  const byPath = new Map();
  for (const item of rawList) {
    const rawPath = typeof item === 'string' ? item : item?.path;
    const cleanPath = String(rawPath || '').trim().replace(/\/+$/, '');
    if (!cleanPath || !cleanPath.startsWith('/')) continue;
    const recursive = typeof item === 'object' && item !== null ? item.recursive !== false : true;
    byPath.set(cleanPath, { path: cleanPath, recursive });
  }
  return [...byPath.values()];
}

export function stateRoot() {
  if (Platform.OS === 'ps5') return `/data/ps5-react/${TITLE_ID}`;
  return FileSystem.dataDir;
}

export function hasSavedSettings() {
  try {
    if (FileSystem.exists(`${stateRoot()}/settings.json`)) return true;
    return Platform.OS === 'ps5' && FileSystem.exists('/download0/settings.json');
  } catch {
    return false;
  }
}

function ensureStateDir() {
  const dir = stateRoot();
  if (!FileSystem.exists(dir)) {
    FileSystem.mkdir(dir, { recursive: true });
  }
  return dir;
}

export function loadSettings() {
  try {
    const path = `${stateRoot()}/settings.json`;
    let srcPath = path;
    if (!FileSystem.exists(path) && Platform.OS === 'ps5' && FileSystem.exists('/download0/settings.json')) {
      srcPath = '/download0/settings.json';
    }
    if (!FileSystem.exists(srcPath)) {
      return {
        ...DEFAULT_SETTINGS,
        scanDirs: [],
      };
    }
    const parsed = JSON.parse(FileSystem.readFile(srcPath));
    const loaded = {
      ps5uploadUrl: normalizeBaseUrl(parsed.ps5uploadUrl) || DEFAULT_SETTINGS.ps5uploadUrl,
      ps5Addr: typeof parsed.ps5Addr === 'string' ? parsed.ps5Addr.trim() : '',
      scanDirs: normalizeScanDirs(parsed.scanDirs),
    };
    if (srcPath !== path && loaded.scanDirs.length) {
      saveSettings(loaded);
    }
    return loaded;
  } catch {
    return {
      ...DEFAULT_SETTINGS,
      scanDirs: [],
    };
  }
}

export function saveSettings(next) {
  const dir = ensureStateDir();
  const clean = {
    ps5uploadUrl: normalizeBaseUrl(next.ps5uploadUrl) || DEFAULT_SETTINGS.ps5uploadUrl,
    ps5Addr: typeof next.ps5Addr === 'string' ? next.ps5Addr.trim() : '',
    scanDirs: normalizeScanDirs(next.scanDirs),
  };
  const path = `${dir}/settings.json`;
  const tmp = `${path}.tmp`;
  FileSystem.writeFile(tmp, JSON.stringify(clean, null, 2), { sync: true });
  FileSystem.rename(tmp, path);
  return clean;
}

export function normalizeBaseUrl(url) {
  const text = String(url || '').trim().replace(/\/+$/, '');
  if (!text) return '';
  if (!/^https?:\/\//i.test(text)) return `http://${text}`;
  return text;
}
