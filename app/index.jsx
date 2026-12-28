import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppRegistry, FocusScope, Image, ScrollView, Text, View, motion, useIsFocused } from '@ps5-react/core';
import glacierBg from './assets/glacier-bg.png';
import { useInterfaceSounds } from './sounds.js';
import { hasSavedSettings, loadSettings, saveSettings } from './state/settings.js';
import { formatBytes, fetchStorageRoots, loadCachedLibrary, scanLibrary, testConnection } from './state/ps5upload-client.js';
import {
  buildInstalledIconUrls,
  cancelBackgroundInstall,
  fetchInstalledSnapshot,
  findSavePaths,
  listInstallDrives,
  loadActiveJobs,
  pollActiveJobs,
  probeShadowMount,
  readInstalledMap,
  refreshStorageDrives,
  sameInstalledMap,
  saveActiveJobs,
  startBackgroundInstall,
  uninstallFromConsole,
} from './state/console-ops.js';
import { Cover } from './ui/Cover.jsx';
import { CircularProgressOverlay } from './ui/CircularProgressOverlay.jsx';
import { Icon } from './ui/Icon.jsx';
import { ButtonHints } from './ui/ButtonHints.jsx';
import { FocusRing, PlatformPill, ShineBorder } from './ui/FocusChrome.jsx';
import { colors } from './ui/colors.js';
import { GameDetailModal } from './ui/GameDetailModal.jsx';
import { SettingsModal } from './ui/SettingsModal.jsx';
import { SetupWizard } from './ui/SetupWizard.jsx';
import { KeyboardDialog } from './ui/KeyboardDialog.jsx';

const FILTERS = [
  ['all', 'All'],
  ['installed', 'Installed'],
  ['missing', 'Not Installed'],
  ['ps5', 'PS5'],
  ['ps4', 'PS4'],
];

const BASE_HINTS = [
  { button: 'cross', label: 'Manage' },
  { button: 'square', label: 'Search' },
  { button: 'triangle', label: 'Rescan' },
  { button: 'l1r1', label: 'Filter' },
  { button: 'options', label: 'Folders' },
];

const COLS = 5;
const CARD_LIFT = { y: -6 };
const CARD_REST = { y: 0 };
const CARD_TRANSITION = { type: 'tween', duration: 0.22, ease: [0.16, 1, 0.3, 1] };

function getCoverSources({ item, installedInfo, ps5uploadUrl, ps5Addr }) {
  const sources = [];
  if (installedInfo) {
    sources.push(...buildInstalledIconUrls({ titleId: item.titleId, ps5uploadUrl, ps5Addr }));
  }
  if (Array.isArray(item.coverUrls)) {
    sources.push(...item.coverUrls);
  } else if (item.coverUrl) {
    sources.push(item.coverUrl);
  }
  return sources;
}

function Capsule({ text, bg = '#091a33cc', fg = colors.muted, icon }) {
  return (
    <View
      style={{
        height: 26,
        paddingHorizontal: 10,
        borderRadius: 999,
        backgroundColor: bg,
        borderWidth: 1,
        borderColor: colors.line,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
      }}
    >
      {icon ? <Icon name={icon} size={11} color={fg} strokeWidth={2.8} /> : null}
      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 13, color: fg }}>{text}</Text>
    </View>
  );
}

function GatePillInner({ label, icon, variant }) {
  const focused = useIsFocused();
  const ink = variant === 'primary' ? '#ffffff' : focused ? colors.fg : colors.muted;
  return (
    <>
      <FocusRing radius={999} offset={-4} />
      {icon ? <Icon name={icon} size={18} color={ink} /> : null}
      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 18, color: ink }}>{label}</Text>
    </>
  );
}

function GatePill({ label, icon, variant = 'secondary', autoFocus, onPress }) {
  return (
    <View
      focusable
      autoFocus={autoFocus}
      onPress={onPress}
      style={({ focused }) => ({
        position: 'relative',
        height: 48,
        paddingHorizontal: 26,
        borderRadius: 999,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 9,
        backgroundColor:
          variant === 'primary'
            ? focused
              ? colors.blueHover
              : colors.blue
            : focused
              ? colors.surface3
              : colors.surface2,
      })}
    >
      <GatePillInner label={label} icon={icon} variant={variant} />
    </View>
  );
}

function FilterTabInner({ label, count, active }) {
  const focused = useIsFocused();
  const ink = active ? '#ffffff' : focused ? colors.fg : colors.muted;
  return (
    <>
      <FocusRing radius={999} offset={-4} />
      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 18, color: ink }}>
        {label}
        {count > 0 ? ` (${count})` : ''}
      </Text>
    </>
  );
}

function FilterTab({ label, count, active, onPress, focusKey, nextFocusRight, nextFocusDown }) {
  return (
    <View
      focusable
      focusKey={focusKey}
      nextFocusRight={nextFocusRight}
      nextFocusDown={nextFocusDown}
      onPress={onPress}
      style={({ focused }) => ({
        position: 'relative',
        height: 44,
        paddingHorizontal: 18,
        borderRadius: 999,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: active ? colors.blue : focused ? colors.surface3 : 'transparent',
      })}
    >
      <FilterTabInner label={label} count={count} active={active} />
    </View>
  );
}

function IconCircleInner({ icon, active }) {
  const focused = useIsFocused();
  return (
    <>
      <FocusRing radius={999} offset={-4} />
      <Icon name={icon} size={20} color={active || focused ? '#ffffff' : colors.muted} />
    </>
  );
}

function IconCircleButton({ icon, active, onPress, focusKey, nextFocusLeft, nextFocusRight, nextFocusDown }) {
  return (
    <View
      focusable
      focusKey={focusKey}
      nextFocusLeft={nextFocusLeft}
      nextFocusRight={nextFocusRight}
      nextFocusDown={nextFocusDown}
      onPress={onPress}
      style={({ focused }) => ({
        position: 'relative',
        width: 46,
        height: 46,
        borderRadius: 999,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: active ? colors.blue : focused ? colors.surface3 : colors.surface,
        borderWidth: 1,
        borderColor: colors.line,
      })}
    >
      <IconCircleInner icon={icon} active={active} />
    </View>
  );
}

function GameTileInner({ item, coverSources, installedInfo, activeJob, isMounting }) {
  const focused = useIsFocused();
  const isTransferring = Boolean(activeJob && !activeJob.done && !activeJob.error);

  return (
    <View style={{ alignItems: 'center' }}>
      <motion.View
        initial={false}
        animate={focused ? CARD_LIFT : CARD_REST}
        transition={CARD_TRANSITION}
        style={{
          position: 'relative',
          width: 256,
          height: 256,
          borderRadius: 128,
          roundedClip: true,
          backgroundColor: colors.surfaceSolid,
          overflow: 'hidden',
        }}
      >
        <Cover
          sources={coverSources}
          titleId={item.titleId}
          title={item.title}
          format={item.format}
          width={256}
          height={256}
          borderRadius={128}
        />

        {isTransferring ? (
          <CircularProgressOverlay
            percent={activeJob.percent}
            label={activeJob.label || 'Sending'}
            size={256}
          />
        ) : null}

        {focused && !isTransferring ? (
          <View
            style={{
              position: 'absolute',
              bottom: 16,
              left: 0,
              right: 0,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <PlatformPill platform={item.platform} />
          </View>
        ) : null}

        {focused ? <ShineBorder radius={128} outerOffset={-3} /> : null}
      </motion.View>

      <View style={{ width: 280, paddingTop: 14, alignItems: 'center', gap: 8 }}>
        <Text
          style={{
            fontFamily: 'Inter-Regular',
            fontSize: 20,
            color: focused ? '#ffffff' : colors.fg,
            textAlign: 'center',
          }}
          numberOfLines={1}
        >
          {item.title}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Capsule text={item.format} bg="#091a33cc" fg={colors.muted} />
          <Capsule text={formatBytes(item.size)} bg="#091a33cc" fg={colors.fg} />
          {isTransferring ? (
            <Capsule text={`${Math.round(activeJob.percent || 0)}%`} bg="#072a4ae6" fg={colors.cyan} />
          ) : activeJob?.error ? (
            <Capsule text="Error" bg="#3b0d14e6" fg={colors.danger} />
          ) : installedInfo ? (
            <Capsule text="Installed" icon="check" bg="#052e16e6" fg={colors.mint} />
          ) : isMounting ? (
            <Capsule text="Mounting..." bg="#072a4ae6" fg={colors.cyan} />
          ) : (
            <Capsule text={item.titleId} bg="#091a33cc" fg={colors.subtle} />
          )}
        </View>
      </View>
    </View>
  );
}

const GameTile = memo(function GameTile({
  item,
  coverSources,
  installedInfo,
  activeJob,
  isMounting,
  autoFocus,
  focusKey,
  nextFocusLeft,
  nextFocusRight,
  nextFocusUp,
  nextFocusDown,
  onOpenItem,
}) {
  return (
    <View
      focusable
      focusKey={focusKey}
      nextFocusLeft={nextFocusLeft}
      nextFocusRight={nextFocusRight}
      nextFocusUp={nextFocusUp}
      nextFocusDown={nextFocusDown}
      autoFocus={autoFocus}
      onPress={() => onOpenItem(item)}
      style={{ width: 288, alignItems: 'center' }}
    >
      <GameTileInner
        item={item}
        coverSources={coverSources}
        installedInfo={installedInfo}
        activeJob={activeJob}
        isMounting={isMounting}
      />
    </View>
  );
});

function StashApp() {
  useInterfaceSounds();

  const [settings, setSettings] = useState(() => loadSettings());
  const [bootPhase, setBootPhase] = useState(() => (hasSavedSettings() ? 'checking' : 'wizard')); // 'checking' | 'offline' | 'wizard' | 'ready'
  const [bootError, setBootError] = useState('');
  const [bootRetrying, setBootRetrying] = useState(false);
  const [wizardAllowCancel, setWizardAllowCancel] = useState(false);

  const [items, setItems] = useState([]);
  const [availableRoots, setAvailableRoots] = useState([]);
  const [defaultConsole, setDefaultConsole] = useState('192.168.1.100');
  const [shadowState, setShadowState] = useState({ available: false, games: [], storage: [] });
  const [installedMap, setInstalledMap] = useState(() => new Map());
  const [activeJobs, setActiveJobs] = useState(() => loadActiveJobs());
  const [mountingTitles, setMountingTitles] = useState(() => new Map());

  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const [selectedItem, setSelectedItem] = useState(null);
  const [uninstallState, setUninstallState] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showSearch, setShowSearch] = useState(false);

  const ps5Addr = settings.ps5Addr || defaultConsole || '192.168.1.100';
  const jobsRef = useRef(activeJobs);
  jobsRef.current = activeJobs;

  const applyConsoleSnapshot = useCallback((smGames, upTitles, available, storageUpdate) => {
    const nextMap = readInstalledMap(smGames, upTitles);
    const now = Date.now();

    setShadowState((prev) => {
      const nextStorage = Array.isArray(storageUpdate) ? storageUpdate : prev.storage;
      if (
        prev.available === available &&
        prev.games.length === smGames.length &&
        prev.storage.length === nextStorage.length
      ) {
        return prev;
      }
      return { available, games: smGames, storage: nextStorage };
    });
    setInstalledMap((prev) => (sameInstalledMap(prev, nextMap) ? prev : nextMap));
    setMountingTitles((prev) => {
      if (!prev.size) return prev;
      let changed = false;
      const next = new Map();
      for (const [tid, until] of prev.entries()) {
        if (!nextMap.has(tid) && now < until) {
          next.set(tid, until);
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    return nextMap;
  }, []);

  const refreshConsoleState = useCallback(
    async (activeSettings = settings, resolvedConsole = '') => {
      const addr = activeSettings.ps5Addr || resolvedConsole || defaultConsole || '192.168.1.100';
      const snap = await fetchInstalledSnapshot({
        ps5uploadUrl: activeSettings.ps5uploadUrl,
        ps5Addr: addr,
      });
      const nextMap = applyConsoleSnapshot(snap.games, snap.upTitles, snap.available, null);
      return { snap, nextMap };
    },
    [settings, defaultConsole, applyConsoleSnapshot],
  );

  const refreshLibrary = useCallback(
    async (activeSettings = settings, forceRefresh = false, precheckedConn = null) => {
      const cached = forceRefresh ? [] : loadCachedLibrary(activeSettings.scanDirs);
      if (cached.length) {
        setItems(cached);
        setLoading(false);
      } else {
        setLoading(true);
        setStatusMsg('Scanning folders...');
      }

      try {
        const conn = precheckedConn || (await testConnection(activeSettings.ps5uploadUrl));
        const resolvedAddr = conn.defaultConsole || defaultConsole || '192.168.1.100';
        if (conn.defaultConsole) setDefaultConsole(conn.defaultConsole);
        if (Array.isArray(conn.roots)) setAvailableRoots(conn.roots);

        const [smProbe, upTitles] = await Promise.all([
          probeShadowMount(),
          refreshConsoleState(activeSettings, resolvedAddr).then((r) => r.snap.upTitles).catch(() => []),
        ]);
        applyConsoleSnapshot(smProbe.games, upTitles, smProbe.available, smProbe.storage);

        const scanned = await scanLibrary({
          ps5uploadUrl: activeSettings.ps5uploadUrl,
          scanDirs: activeSettings.scanDirs,
          forceRefresh,
          onProgress: cached.length ? undefined : (msg) => setStatusMsg(msg),
        });
        setItems(scanned);
        setStatusMsg('');
        await refreshConsoleState(activeSettings, resolvedAddr);
      } catch (err) {
        if (!cached.length) setStatusMsg(`Offline: ${err.message}`);
        await refreshConsoleState(activeSettings, defaultConsole);
      } finally {
        setLoading(false);
      }
    },
    [settings, defaultConsole, refreshConsoleState, applyConsoleSnapshot],
  );

  const verifyStartupAndEnter = useCallback(
    async (activeSettings = settings) => {
      setBootRetrying(true);
      setBootError('');
      try {
        const conn = await testConnection(activeSettings.ps5uploadUrl);
        setBootPhase('ready');
        setWizardAllowCancel(false);
        void refreshLibrary(activeSettings, false, conn);
      } catch (err) {
        setItems([]);
        setBootError(String(err?.message || 'Unable to reach ps5upload server.'));
        setBootPhase('offline');
      } finally {
        setBootRetrying(false);
      }
    },
    [settings, refreshLibrary],
  );

  useEffect(() => {
    if (bootPhase === 'checking') {
      void verifyStartupAndEnter(settings);
    }
  }, []);

  useEffect(() => {
    if (bootPhase !== 'ready') return undefined;
    const fast = mountingTitles.size > 0;
    const ms = fast ? 1500 : 3500;
    const timer = setInterval(() => {
      if (!showSettings && !showSearch) {
        void refreshConsoleState(settings, ps5Addr);
      }
    }, ms);
    return () => clearInterval(timer);
  }, [bootPhase, mountingTitles.size, settings, ps5Addr, showSettings, showSearch, refreshConsoleState]);

  useEffect(() => {
    if (!selectedItem || bootPhase !== 'ready') return;
    void refreshStorageDrives().then((storage) => {
      if (storage.length) {
        setShadowState((prev) => ({ ...prev, available: true, storage }));
      }
    });
  }, [selectedItem, bootPhase]);

  const hasLiveJobs = useMemo(
    () => activeJobs.some((j) => !j.done && !j.error),
    [activeJobs],
  );

  useEffect(() => {
    if (bootPhase !== 'ready' || !hasLiveJobs) return undefined;
    let alive = true;

    const tick = async () => {
      const current = jobsRef.current;
      if (!current.some((j) => !j.done && !j.error)) return;
      const updated = await pollActiveJobs({
        ps5uploadUrl: settings.ps5uploadUrl,
        ps5Addr,
        jobs: current,
      });
      if (!alive) return;

      const completed = updated.filter((j) => j.done && !j.error);
      const remaining = updated.filter((j) => !j.done || Boolean(j.error));
      saveActiveJobs(remaining);
      setActiveJobs(remaining);

      if (completed.length) {
        const until = Date.now() + 28000;
        setMountingTitles((prev) => {
          const next = new Map(prev);
          for (const c of completed) {
            if (c.kind === 'image' && c.titleId) next.set(c.titleId, until);
          }
          return next;
        });
        void refreshConsoleState(settings, ps5Addr);
      }
    };

    const timer = setInterval(() => {
      void tick();
    }, 750);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [bootPhase, hasLiveJobs, settings, ps5Addr, refreshConsoleState]);

  const activeJobByKey = useMemo(() => {
    const map = new Map();
    for (const j of activeJobs) {
      map.set(j.path || j.key, j);
    }
    return map;
  }, [activeJobs]);

  const coverMap = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      const inst = installedMap.get(item.titleId) || null;
      map.set(
        item.path,
        getCoverSources({
          item,
          installedInfo: inst,
          ps5uploadUrl: settings.ps5uploadUrl,
          ps5Addr,
        }),
      );
    }
    return map;
  }, [items, installedMap, settings.ps5uploadUrl, ps5Addr]);

  const filterCounts = useMemo(() => {
    let installed = 0;
    let missing = 0;
    let ps5 = 0;
    let ps4 = 0;
    for (const item of items) {
      const isInst = installedMap.has(item.titleId);
      if (isInst) installed++;
      else missing++;
      if (item.platform === 'ps5') ps5++;
      if (item.platform === 'ps4') ps4++;
    }
    return {
      all: items.length,
      installed,
      missing,
      ps5,
      ps4,
    };
  }, [items, installedMap]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const isInst = installedMap.has(item.titleId);
      if (filter === 'installed' && !isInst) return false;
      if (filter === 'missing' && isInst) return false;
      if (filter === 'ps5' && item.platform !== 'ps5') return false;
      if (filter === 'ps4' && item.platform !== 'ps4') return false;
      if (q) {
        const hay = `${item.title} ${item.titleId} ${item.filename}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, installedMap, filter, query]);

  const rows = useMemo(() => {
    const out = [];
    for (let i = 0; i < filtered.length; i += COLS) {
      out.push(filtered.slice(i, i + COLS));
    }
    return out;
  }, [filtered]);

  const drives = useMemo(() => listInstallDrives(shadowState.storage), [shadowState.storage]);

  const stepFilter = (delta) => {
    const idx = FILTERS.findIndex(([id]) => id === filter);
    const next = (idx + delta + FILTERS.length) % FILTERS.length;
    setFilter(FILTERS[next][0]);
  };

  const handleOpenItem = useCallback((item) => {
    setSelectedItem(item);
  }, []);

  const handleInstall = async (driveRoot) => {
    if (!selectedItem) return;
    try {
      const job = await startBackgroundInstall({
        item: selectedItem,
        driveRoot,
        ps5uploadUrl: settings.ps5uploadUrl,
        ps5Addr,
      });
      setActiveJobs((prev) => {
        const next = [...prev.filter((j) => (j.path || j.key) !== selectedItem.path), job];
        saveActiveJobs(next);
        return next;
      });
      setStatusMsg('');
    } catch (err) {
      setActiveJobs((prev) => [
        ...prev.filter((j) => (j.path || j.key) !== selectedItem.path),
        {
          key: selectedItem.path,
          path: selectedItem.path,
          title: selectedItem.title,
          titleId: selectedItem.titleId,
          done: false,
          error: err.message,
        },
      ]);
    }
  };

  const handleCancelInstall = async (job) => {
    if (!job) return;
    await cancelBackgroundInstall({
      job,
      ps5uploadUrl: settings.ps5uploadUrl,
      ps5Addr,
    });
    setActiveJobs((prev) => {
      const next = prev.filter((j) => (j.path || j.key) !== (job.path || job.key));
      saveActiveJobs(next);
      return next;
    });
    setStatusMsg('');
  };

  const handleUninstall = async (deleteSaves) => {
    if (!selectedItem) return;
    const targetId = selectedItem.titleId;
    setUninstallState({ percent: 35, message: `Uninstalling ${selectedItem.title}...`, error: '' });
    try {
      await uninstallFromConsole({
        titleId: targetId,
        deleteSaves,
        ps5uploadUrl: settings.ps5uploadUrl,
        ps5Addr,
        onProgress: (msg) => setUninstallState({ percent: 65, message: msg, error: '' }),
      });
      await refreshConsoleState(settings, ps5Addr);
      setUninstallState(null);
      setSelectedItem(null);
    } catch (err) {
      setUninstallState({ percent: 0, message: 'Uninstall failed', error: err.message });
    }
  };

  const liveJobCount = activeJobs.filter((j) => !j.done && !j.error).length;
  const firstRightKey = query ? 'btn:query' : 'btn:search';

  return (
    <View style={{ position: 'relative', width: 1920, height: 1080, backgroundColor: colors.canvas }}>
      <Image
        layer
        source={glacierBg}
        resizeMode="stretch"
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
      />

      {bootPhase === 'checking' ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <View
            style={{
              width: 680,
              backgroundColor: colors.surfaceSolid,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: colors.line,
              padding: 44,
              alignItems: 'center',
              gap: 16,
            }}
          >
            <Icon name="layers" size={38} color={colors.cyan} />
            <Text style={{ fontFamily: 'Inter-Regular', fontSize: 30, color: colors.fg }}>
              Connecting to ps5upload...
            </Text>
            <Text style={{ fontFamily: 'Inter-Regular', fontSize: 17, color: colors.muted }}>
              {settings.ps5uploadUrl}
            </Text>
          </View>
        </View>
      ) : bootPhase === 'offline' ? (
        <FocusScope trap autoFocus>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <View
              style={{
                width: 820,
                backgroundColor: colors.surfaceSolid,
                borderRadius: 24,
                borderWidth: 1,
                borderColor: colors.line,
                padding: 42,
                gap: 20,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Icon name="alert" size={32} color={colors.amber} />
                <View style={{ gap: 2 }}>
                  <Text style={{ fontFamily: 'Inter-Regular', fontSize: 30, color: colors.fg }}>
                    Unable to Connect to ps5upload
                  </Text>
                  <Text style={{ fontFamily: 'Inter-Regular', fontSize: 16, color: colors.subtle }}>
                    {settings.ps5uploadUrl}
                  </Text>
                </View>
              </View>

              <View
                style={{
                  paddingHorizontal: 18,
                  paddingVertical: 14,
                  borderRadius: 14,
                  backgroundColor: '#250c14',
                  borderWidth: 1,
                  borderColor: '#7f1d1d',
                }}
              >
                <Text style={{ fontFamily: 'Inter-Regular', fontSize: 17, color: colors.danger }}>
                  {bootError || 'Server did not respond.'}
                </Text>
              </View>

              <Text style={{ fontFamily: 'Inter-Regular', fontSize: 16, color: colors.muted }}>
                Make sure ps5upload is running on your host and reachable on this network, then retry or update the server settings.
              </Text>

              <View style={{ flexDirection: 'row', gap: 14, justifyContent: 'flex-end', marginTop: 6 }}>
                <GatePill
                  label="Change Server / Setup Wizard"
                  icon="settings"
                  onPress={() => {
                    setWizardAllowCancel(true);
                    setBootPhase('wizard');
                  }}
                />
                <GatePill
                  label={bootRetrying ? 'Checking...' : 'Retry Connection'}
                  icon="refresh"
                  variant="primary"
                  autoFocus
                  onPress={() => void verifyStartupAndEnter(settings)}
                />
              </View>
            </View>
          </View>
        </FocusScope>
      ) : bootPhase === 'wizard' ? (
        <SetupWizard
          initialSettings={settings}
          allowCancel={wizardAllowCancel}
          onCancel={() => {
            setWizardAllowCancel(false);
            setBootPhase('offline');
          }}
          onComplete={({ nextSettings, connectionInfo }) => {
            const saved = saveSettings(nextSettings);
            setSettings(saved);
            setWizardAllowCancel(false);
            setBootError('');
            setBootPhase('ready');
            void refreshLibrary(saved, true, connectionInfo);
          }}
        />
      ) : (
        <FocusScope
          onAction={(action) => {
            if (selectedItem || showSettings || showSearch) return false;
            if (action === 'l1') {
              stepFilter(-1);
              return true;
            }
            if (action === 'r1') {
              stepFilter(1);
              return true;
            }
            if (action === 'triangle') {
              void refreshLibrary(settings, true);
              return true;
            }
            if (action === 'square') {
              setShowSearch(true);
              return true;
            }
            if (action === 'options') {
              setShowSettings(true);
              return true;
            }
            return false;
          }}
        >
          <View style={{ flex: 1 }}>
            {/* HEADER */}
            <FocusScope row focusKey="header" restoreFocus={false}>
              <View
                style={{
                  height: 92,
                  paddingHorizontal: 64,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: '#020b187a',
                  borderBottomWidth: 1,
                  borderColor: colors.line,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 36 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Icon name="layers" size={26} color={colors.cyan} strokeWidth={2.2} />
                    <Text style={{ fontFamily: 'Inter-Regular', fontSize: 28, color: colors.fg }}>STASH</Text>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {FILTERS.map(([id, label], idx) => (
                      <FilterTab
                        key={id}
                        focusKey={`tab:${id}`}
                        nextFocusRight={idx === FILTERS.length - 1 ? firstRightKey : undefined}
                        label={label}
                        count={filterCounts[id] ?? 0}
                        active={filter === id}
                        onPress={() => setFilter(id)}
                      />
                    ))}
                  </View>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  {query ? (
                    <View
                      focusable
                      focusKey="btn:query"
                      nextFocusLeft="tab:ps4"
                      nextFocusRight="btn:search"
                      onPress={() => setQuery('')}
                      style={({ focused }) => ({
                        position: 'relative',
                        height: 40,
                        paddingHorizontal: 14,
                        borderRadius: 999,
                        backgroundColor: focused ? colors.surface3 : colors.surface2,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      })}
                    >
                      <FocusRing radius={999} offset={-4} />
                      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 16, color: colors.fg }}>{query}</Text>
                      <Icon name="x" size={14} color={colors.muted} />
                    </View>
                  ) : null}

                  {statusMsg ? (
                    <View
                      style={{
                        height: 34,
                        paddingHorizontal: 14,
                        borderRadius: 999,
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.line,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <View style={{ width: 7, height: 7, borderRadius: 999, backgroundColor: colors.amber }} />
                      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 15, color: colors.muted }}>{statusMsg}</Text>
                    </View>
                  ) : (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 4 }}>
                      <View
                        style={{
                          height: 34,
                          paddingHorizontal: 14,
                          borderRadius: 999,
                          backgroundColor: colors.surface,
                          borderWidth: 1,
                          borderColor: colors.line,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 7,
                        }}
                      >
                        <View
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: 999,
                            backgroundColor: shadowState.available ? colors.mint : colors.amber,
                          }}
                        />
                        <Text style={{ fontFamily: 'Inter-Regular', fontSize: 15, color: colors.muted }}>
                          {items.length} packages
                        </Text>
                      </View>
                      {liveJobCount > 0 ? (
                        <View
                          style={{
                            height: 34,
                            paddingHorizontal: 14,
                            borderRadius: 999,
                            backgroundColor: '#072a4ae6',
                            borderWidth: 1,
                            borderColor: '#38bdf855',
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 7,
                          }}
                        >
                          <View style={{ width: 7, height: 7, borderRadius: 999, backgroundColor: colors.cyan }} />
                          <Text style={{ fontFamily: 'Inter-Regular', fontSize: 15, color: colors.cyan }}>
                            {liveJobCount} installing
                          </Text>
                        </View>
                      ) : (
                        <View
                          style={{
                            height: 34,
                            paddingHorizontal: 14,
                            borderRadius: 999,
                            backgroundColor: '#052e16e6',
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <Icon name="check" size={12} color={colors.mint} strokeWidth={2.6} />
                          <Text style={{ fontFamily: 'Inter-Regular', fontSize: 15, color: colors.mint }}>
                            {filterCounts.installed} installed
                          </Text>
                        </View>
                      )}
                    </View>
                  )}

                  <IconCircleButton
                    focusKey="btn:search"
                    nextFocusLeft={query ? 'btn:query' : 'tab:ps4'}
                    nextFocusRight="btn:refresh"
                    icon="search"
                    active={Boolean(query)}
                    onPress={() => setShowSearch(true)}
                  />
                  <IconCircleButton
                    focusKey="btn:refresh"
                    nextFocusLeft="btn:search"
                    nextFocusRight="btn:settings"
                    icon="refresh"
                    onPress={() => void refreshLibrary(settings, true)}
                  />
                  <IconCircleButton
                    focusKey="btn:settings"
                    nextFocusLeft="btn:refresh"
                    icon="folder"
                    onPress={() => setShowSettings(true)}
                  />
                </View>
              </View>
            </FocusScope>

            {/* CIRCULAR GAME GRID */}
            <FocusScope focusKey="grid" restoreFocus={false}>
              <ScrollView style={{ flex: 1, paddingHorizontal: 64 }}>
                {loading && !items.length ? (
                  <View style={{ paddingTop: 180, alignItems: 'center', gap: 14 }}>
                    <Icon name="refresh" size={34} color={colors.cyan} />
                    <Text style={{ fontFamily: 'Inter-Regular', fontSize: 22, color: colors.muted }}>
                      {statusMsg || 'Scanning folders...'}
                    </Text>
                  </View>
                ) : !filtered.length ? (
                  <View style={{ paddingTop: 160, alignItems: 'center', gap: 12 }}>
                    <Icon name="folder" size={38} color={colors.subtle} />
                    <Text style={{ fontFamily: 'Inter-Regular', fontSize: 26, color: colors.fg }}>
                      No packaged games in selected folders
                    </Text>
                    <Text style={{ fontFamily: 'Inter-Regular', fontSize: 18, color: colors.muted }}>
                      Open the folder button in the top-right to select ps5upload directories to scan.
                    </Text>
                  </View>
                ) : (
                  <View style={{ gap: 40, paddingTop: 40, paddingBottom: 40 }}>
                    {rows.map((rowItems, rowIdx) => (
                      <View key={`row-${rowIdx}`} style={{ flexDirection: 'row', gap: 88, alignItems: 'flex-start' }}>
                        {rowItems.map((item, colIdx) => {
                          const inst = installedMap.get(item.titleId);
                          const idx = rowIdx * COLS + colIdx;
                          const total = filtered.length;
                          const nextDownKey =
                            idx + COLS < total
                              ? `card-${idx + COLS}`
                              : rowIdx + 1 < rows.length
                                ? `card-${total - 1}`
                                : `card-${idx}`;
                          return (
                            <GameTile
                              key={item.path}
                              focusKey={`card-${idx}`}
                              nextFocusLeft={colIdx === 0 ? `card-${Math.max(0, idx - 1)}` : undefined}
                              nextFocusRight={
                                colIdx === COLS - 1 && idx + 1 < total
                                  ? `card-${idx + 1}`
                                  : idx === total - 1
                                    ? `card-${idx}`
                                    : undefined
                              }
                              nextFocusUp={rowIdx > 0 ? `card-${idx - COLS}` : undefined}
                              nextFocusDown={nextDownKey}
                              item={item}
                              coverSources={coverMap.get(item.path) || []}
                              installedInfo={inst}
                              activeJob={activeJobByKey.get(item.path) || null}
                              isMounting={!inst && mountingTitles.has(item.titleId)}
                              autoFocus={rowIdx === 0 && colIdx === 0}
                              onOpenItem={handleOpenItem}
                            />
                          );
                        })}
                      </View>
                    ))}
                  </View>
                )}
              </ScrollView>
            </FocusScope>

            {/* BOTTOM FOOTER */}
            <View
              style={{
                height: 54,
                paddingHorizontal: 64,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#020b188c',
                borderTopWidth: 1,
                borderColor: colors.line,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon name="folder" size={16} color={colors.subtle} />
                <Text style={{ fontFamily: 'Inter-Regular', fontSize: 15, color: colors.subtle }} numberOfLines={1}>
                  {settings.scanDirs.map((d) => d.path).join('   |   ')}
                </Text>
              </View>
              <ButtonHints hints={BASE_HINTS} />
            </View>

            {selectedItem ? (
              <GameDetailModal
                item={selectedItem}
                coverSources={coverMap.get(selectedItem.path) || []}
                installedInfo={installedMap.get(selectedItem.titleId) || null}
                saveInfo={findSavePaths(selectedItem.titleId)}
                drives={drives}
                activeJob={activeJobByKey.get(selectedItem.path) || null}
                uninstallState={uninstallState}
                onInstall={handleInstall}
                onCancelInstall={handleCancelInstall}
                onUninstall={handleUninstall}
                onDismissError={() => {
                  const p = selectedItem.path;
                  setActiveJobs((prev) => {
                    const next = prev.filter((j) => (j.path || j.key) !== p);
                    saveActiveJobs(next);
                    return next;
                  });
                  setUninstallState(null);
                }}
                onClose={() => {
                  if (!uninstallState || uninstallState.error) {
                    setUninstallState(null);
                    setSelectedItem(null);
                  }
                }}
              />
            ) : null}

            {showSettings ? (
              <SettingsModal
                settings={settings}
                availableRoots={availableRoots}
                onSave={(next) => {
                  const saved = saveSettings(next);
                  setSettings(saved);
                }}
                onRescan={(next) => void refreshLibrary(next || settings, true)}
                onClose={() => setShowSettings(false)}
              />
            ) : null}

            {showSearch ? (
              <KeyboardDialog
                title="Search Library"
                initial={query}
                onConfirm={(val) => {
                  setQuery(val);
                  setShowSearch(false);
                }}
                onClose={() => setShowSearch(false)}
              />
            ) : null}
          </View>
        </FocusScope>
      )}
    </View>
  );
}

AppRegistry.registerComponent('stash', () => StashApp);
