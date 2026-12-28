import { useCallback, useRef, useState } from 'react';
import { FocusScope, ScrollView, Text, View, useIsFocused } from '@ps5-react/core';
import { listSubfolders, testConnection } from '../state/ps5upload-client.js';
import { normalizeBaseUrl } from '../state/settings.js';
import { KeyboardDialog } from './KeyboardDialog.jsx';
import { Icon } from './Icon.jsx';
import { ButtonGlyph } from './ButtonHints.jsx';
import { FocusRing } from './FocusChrome.jsx';
import { colors } from './colors.js';

function WizardPillInner({ label, icon, button, variant, disabled }) {
  const focused = useIsFocused();
  const ink = disabled
    ? colors.subtle
    : variant === 'primary' || variant === 'mint'
      ? '#ffffff'
      : focused
        ? colors.fg
        : colors.muted;
  return (
    <>
      <FocusRing radius={999} offset={-4} />
      {icon ? <Icon name={icon} size={17} color={ink} /> : null}
      {button ? <ButtonGlyph button={button} size={19} /> : null}
      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 17, color: ink }}>{label}</Text>
    </>
  );
}

function WizardPill({ label, icon, button, variant = 'secondary', disabled = false, autoFocus, onPress }) {
  return (
    <View
      focusable
      autoFocus={autoFocus}
      onPress={onPress}
      style={({ focused }) => {
        let bg = colors.surface2;
        if (disabled) bg = '#07162c80';
        else if (variant === 'primary') bg = focused ? colors.blueHover : colors.blue;
        else if (variant === 'mint') bg = '#065f46';
        else bg = focused ? colors.surface3 : colors.surface2;
        return {
          position: 'relative',
          height: 46,
          paddingHorizontal: 22,
          borderRadius: 999,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          backgroundColor: bg,
          ...(disabled ? { borderWidth: 1, borderColor: colors.line } : {}),
        };
      }}
    >
      <WizardPillInner label={label} icon={icon} button={button} variant={variant} disabled={disabled} />
    </View>
  );
}

function WizardField({ label, value, autoFocus, width, onPress }) {
  return (
    <View
      focusable
      autoFocus={autoFocus}
      onPress={onPress}
      style={({ focused }) => ({
        position: 'relative',
        flex: width ? undefined : 1,
        width,
        paddingHorizontal: 18,
        paddingVertical: 14,
        borderRadius: 14,
        backgroundColor: focused ? colors.surface3 : colors.surface2,
        borderWidth: 1,
        borderColor: colors.line,
        gap: 4,
      })}
    >
      <FocusRing radius={14} offset={-4} />
      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 14, color: colors.subtle }}>{label}</Text>
      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 20, color: colors.fg }} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export function SetupWizard({ initialSettings, allowCancel = false, onComplete, onCancel }) {
  const [step, setStep] = useState('connect'); // 'connect' | 'folders'
  const [ps5uploadUrl, setPs5uploadUrl] = useState(
    () => initialSettings?.ps5uploadUrl || 'http://192.168.1.233:19113',
  );
  const [ps5Addr, setPs5Addr] = useState(() => initialSettings?.ps5Addr || '');
  const [scanDirs, setScanDirs] = useState([]); // Always starts empty for explicit user selection

  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState('');
  const [connectionInfo, setConnectionInfo] = useState(null);

  const [roots, setRoots] = useState([]);
  const [browsePath, setBrowsePath] = useState('');
  const [subfolders, setSubfolders] = useState([]);
  const [dirPackageCount, setDirPackageCount] = useState(0);
  const [browsing, setBrowsing] = useState(false);
  const [folderStatus, setFolderStatus] = useState('');
  const [editing, setEditing] = useState(null); // null | 'url' | 'addr' | 'custom-dir'

  const dirCacheRef = useRef(new Map());

  const loadFolder = useCallback(
    async (targetPath, explicitRoots, baseUrlOverride) => {
      const base = normalizeBaseUrl(baseUrlOverride || ps5uploadUrl) || ps5uploadUrl;
      const rootList = explicitRoots || roots;
      setBrowsing(true);
      setFolderStatus('');
      try {
        if (!targetPath) {
          setBrowsePath('');
          setSubfolders(rootList.map((p) => ({ name: p, path: p })));
          setDirPackageCount(0);
        } else {
          const cacheKey = `${base}|${targetPath}`;
          let res = dirCacheRef.current.get(cacheKey);
          if (!res) {
            res = await listSubfolders(base, targetPath);
            dirCacheRef.current.set(cacheKey, res);
          }
          setBrowsePath(targetPath);
          setSubfolders(res.dirs);
          setDirPackageCount(res.packageCount);
        }
      } catch (err) {
        setFolderStatus(`Browse failed: ${err.message}`);
      } finally {
        setBrowsing(false);
      }
    },
    [ps5uploadUrl, roots],
  );

  const handleConnect = async () => {
    if (connecting) return;
    const normalized = normalizeBaseUrl(ps5uploadUrl);
    if (!normalized) {
      setConnectError('Enter a ps5upload server URL first.');
      return;
    }
    setPs5uploadUrl(normalized);
    setConnecting(true);
    setConnectError('');
    try {
      const res = await testConnection(normalized);
      const nextRoots = Array.isArray(res.roots) ? res.roots : [];
      dirCacheRef.current.clear();
      setConnectionInfo(res);
      setRoots(nextRoots);
      setScanDirs([]);
      setStep('folders');
      await loadFolder('', nextRoots, normalized);
    } catch (err) {
      setConnectError(`Could not reach ${normalized}: ${err.message}`);
    } finally {
      setConnecting(false);
    }
  };

  const isSelected = (path) => scanDirs.some((d) => d.path === path);

  const toggleFolder = (path) => {
    const clean = String(path || '').trim().replace(/\/+$/, '');
    if (!clean || !clean.startsWith('/')) return;
    setFolderStatus('');
    setScanDirs((prev) => {
      if (prev.some((d) => d.path === clean)) {
        return prev.filter((d) => d.path !== clean);
      }
      return [...prev, { path: clean, recursive: true }];
    });
  };

  const toggleRecursive = (path) => {
    setScanDirs((prev) => prev.map((d) => (d.path === path ? { ...d, recursive: !d.recursive } : d)));
  };

  const removeFolder = (path) => {
    setScanDirs((prev) => prev.filter((d) => d.path !== path));
  };

  const goUp = () => {
    if (!browsePath || roots.includes(browsePath)) {
      void loadFolder('');
      return;
    }
    const idx = browsePath.lastIndexOf('/');
    void loadFolder(idx > 0 ? browsePath.slice(0, idx) : '');
  };

  const finishSetup = () => {
    if (!scanDirs.length) {
      setFolderStatus('Select at least one folder to scan before continuing.');
      return;
    }
    onComplete({
      nextSettings: {
        ps5uploadUrl: normalizeBaseUrl(ps5uploadUrl),
        ps5Addr: ps5Addr.trim(),
        scanDirs,
      },
      connectionInfo,
    });
  };

  return (
    <FocusScope
      trap
      autoFocus
      onBack={() => {
        if (editing) return false;
        if (step === 'folders') {
          setStep('connect');
          return true;
        }
        if (allowCancel && onCancel) {
          onCancel();
          return true;
        }
        return true;
      }}
    >
      <View
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          zIndex: 35,
          backgroundColor: '#020b18c4',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {step === 'connect' ? (
          <View
            style={{
              width: 960,
              backgroundColor: colors.surfaceSolid,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: colors.line,
              padding: 40,
              gap: 24,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Icon name="layers" size={30} color={colors.cyan} strokeWidth={2.2} />
                <View style={{ gap: 2 }}>
                  <Text style={{ fontFamily: 'Inter-Regular', fontSize: 32, color: colors.fg }}>
                    Welcome to Stash
                  </Text>
                  <Text style={{ fontFamily: 'Inter-Regular', fontSize: 16, color: colors.subtle }}>
                    Step 1 of 2 — Connect to your ps5upload server
                  </Text>
                </View>
              </View>
              <View
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 6,
                  borderRadius: 999,
                  backgroundColor: colors.surface2,
                  borderWidth: 1,
                  borderColor: colors.line,
                }}
              >
                <Text style={{ fontFamily: 'Inter-Regular', fontSize: 14, color: colors.cyan }}>Step 1 / 2</Text>
              </View>
            </View>

            <Text style={{ fontFamily: 'Inter-Regular', fontSize: 17, color: colors.muted }}>
              Verify or edit your ps5upload server address below, then press Connect to load available folders. Requires ps5upload, kstuff, ShadowMount+, and elfldr (9021).
            </Text>

            <View style={{ gap: 14 }}>
              <WizardField
                label="ps5upload Server URL (press Cross to edit)"
                value={ps5uploadUrl}
                onPress={() => setEditing('url')}
              />
              <WizardField
                label="PS5 Console IP Override (optional — leave Auto for server default)"
                value={ps5Addr || 'Auto (detected by ps5upload)'}
                onPress={() => setEditing('addr')}
              />
            </View>

            {connectError ? (
              <View
                style={{
                  paddingHorizontal: 18,
                  paddingVertical: 14,
                  borderRadius: 14,
                  backgroundColor: '#250c14',
                  borderWidth: 1,
                  borderColor: '#7f1d1d',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <Icon name="alert" size={18} color={colors.danger} />
                <Text style={{ fontFamily: 'Inter-Regular', fontSize: 16, color: colors.danger, flex: 1 }}>
                  {connectError}
                </Text>
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginTop: 4 }}>
              {allowCancel && onCancel ? (
                <WizardPill label="Back" button="circle" onPress={onCancel} />
              ) : null}
              <WizardPill
                label={connecting ? 'Connecting...' : 'Connect'}
                icon="refresh"
                variant="primary"
                autoFocus
                onPress={handleConnect}
              />
            </View>
          </View>
        ) : (
          <View
            style={{
              width: 1320,
              backgroundColor: colors.surfaceSolid,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: colors.line,
              padding: 34,
              gap: 20,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Icon name="folder" size={28} color={colors.cyan} />
                <View style={{ gap: 2 }}>
                  <Text style={{ fontFamily: 'Inter-Regular', fontSize: 30, color: colors.fg }}>
                    Select Game Folders
                  </Text>
                  <Text style={{ fontFamily: 'Inter-Regular', fontSize: 15, color: colors.mint }}>
                    Connected to ps5upload v{connectionInfo?.version || '?'} (PS5: {ps5Addr || connectionInfo?.defaultConsole || 'auto'})
                  </Text>
                </View>
              </View>
              <View
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 6,
                  borderRadius: 999,
                  backgroundColor: colors.surface2,
                  borderWidth: 1,
                  borderColor: colors.line,
                }}
              >
                <Text style={{ fontFamily: 'Inter-Regular', fontSize: 14, color: colors.cyan }}>Step 2 / 2</Text>
              </View>
            </View>

            {folderStatus ? (
              <View
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderRadius: 12,
                  backgroundColor: '#071b30',
                  borderWidth: 1,
                  borderColor: colors.line,
                }}
              >
                <Text style={{ fontFamily: 'Inter-Regular', fontSize: 16, color: colors.amber }}>{folderStatus}</Text>
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', gap: 18, height: 430 }}>
              {/* LEFT: SELECTED FOLDERS */}
              <View
                style={{
                  flex: 1,
                  backgroundColor: colors.canvas,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: colors.line,
                  padding: 18,
                  gap: 12,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontFamily: 'Inter-Regular', fontSize: 20, color: colors.fg }}>
                    Selected Folders ({scanDirs.length})
                  </Text>
                  <WizardPill label="Type Path" icon="plus" onPress={() => setEditing('custom-dir')} />
                </View>

                <ScrollView style={{ flex: 1 }}>
                  {!scanDirs.length ? (
                    <View style={{ paddingTop: 48, paddingHorizontal: 12, alignItems: 'center', gap: 8 }}>
                      <Icon name="folder" size={30} color={colors.subtle} />
                      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 17, color: colors.muted, textAlign: 'center' }}>
                        No folders selected yet.
                      </Text>
                      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 15, color: colors.subtle, textAlign: 'center' }}>
                        Browse on the right and press Add on one or more folders to continue.
                      </Text>
                    </View>
                  ) : (
                    <View style={{ gap: 10, paddingBottom: 8 }}>
                      {scanDirs.map((dir) => (
                        <View
                          key={dir.path}
                          style={{
                            backgroundColor: colors.surface2,
                            borderRadius: 14,
                            padding: 14,
                            gap: 10,
                          }}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <Icon name="folder" size={16} color={colors.cyan} />
                            <Text style={{ fontFamily: 'Inter-Regular', fontSize: 16, color: colors.fg }} numberOfLines={1}>
                              {dir.path}
                            </Text>
                          </View>
                          <View style={{ flexDirection: 'row', gap: 10 }}>
                            <WizardPill
                              label={dir.recursive ? 'Subfolders: On' : 'Top-Level Only'}
                              icon="layers"
                              variant={dir.recursive ? 'primary' : 'secondary'}
                              onPress={() => toggleRecursive(dir.path)}
                            />
                            <WizardPill label="Remove" icon="trash" onPress={() => removeFolder(dir.path)} />
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                </ScrollView>
              </View>

              {/* RIGHT: BROWSE SERVER FOLDERS */}
              <View
                style={{
                  flex: 1.25,
                  backgroundColor: colors.canvas,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: colors.line,
                  padding: 18,
                  gap: 12,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontFamily: 'Inter-Regular', fontSize: 20, color: colors.fg }} numberOfLines={1}>
                    {browsePath || 'Server Storage Roots'}
                  </Text>
                  {browsePath ? (
                    <Text style={{ fontFamily: 'Inter-Regular', fontSize: 15, color: colors.subtle }}>
                      {dirPackageCount} image(s)
                    </Text>
                  ) : null}
                </View>

                {browsePath ? (
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <WizardPill label="Up" icon="arrowLeft" onPress={goUp} />
                    <WizardPill
                      label={isSelected(browsePath) ? 'Selected (Remove)' : 'Add This Folder'}
                      icon={isSelected(browsePath) ? 'check' : 'plus'}
                      variant={isSelected(browsePath) ? 'mint' : 'primary'}
                      onPress={() => toggleFolder(browsePath)}
                    />
                  </View>
                ) : null}

                <ScrollView style={{ flex: 1 }}>
                  <View style={{ gap: 8, paddingBottom: 8 }}>
                    {browsing ? (
                      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 16, color: colors.muted }}>Loading folders...</Text>
                    ) : !subfolders.length ? (
                      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 16, color: colors.muted }}>
                        No subfolders here.
                      </Text>
                    ) : (
                      subfolders.map((folder, idx) => {
                        const selected = isSelected(folder.path);
                        return (
                          <View key={folder.path} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                            <View
                              focusable
                              autoFocus={!browsePath && idx === 0}
                              onPress={() => void loadFolder(folder.path)}
                              style={({ focused }) => ({
                                position: 'relative',
                                flex: 1,
                                paddingHorizontal: 16,
                                paddingVertical: 11,
                                borderRadius: 12,
                                backgroundColor: focused ? colors.surface3 : colors.surface2,
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                              })}
                            >
                              <FocusRing radius={12} offset={-3} />
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                                <Icon name="folder" size={17} color={colors.muted} />
                                <Text style={{ fontFamily: 'Inter-Regular', fontSize: 17, color: colors.fg }} numberOfLines={1}>
                                  {folder.name}
                                </Text>
                              </View>
                              <Icon name="chevronRight" size={18} color={colors.subtle} />
                            </View>
                            <WizardPill
                              label={selected ? 'Added' : 'Add'}
                              icon={selected ? 'check' : 'plus'}
                              variant={selected ? 'mint' : 'secondary'}
                              onPress={() => toggleFolder(folder.path)}
                            />
                          </View>
                        );
                      })
                    )}
                  </View>
                </ScrollView>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 14, justifyContent: 'space-between', alignItems: 'center' }}>
              <WizardPill
                label="Back to Server"
                icon="arrowLeft"
                onPress={() => setStep('connect')}
              />
              <WizardPill
                label="Finish & Scan"
                icon="check"
                variant="primary"
                disabled={!scanDirs.length}
                onPress={finishSetup}
              />
            </View>
          </View>
        )}
      </View>

      {editing === 'url' ? (
        <KeyboardDialog
          title="Edit ps5upload URL"
          initial={ps5uploadUrl}
          urlMode
          onConfirm={(val) => {
            if (val) setPs5uploadUrl(val);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      ) : null}

      {editing === 'addr' ? (
        <KeyboardDialog
          title="PS5 Console IP (leave empty for Auto)"
          initial={ps5Addr}
          urlMode
          onConfirm={(val) => {
            setPs5Addr(val);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      ) : null}

      {editing === 'custom-dir' ? (
        <KeyboardDialog
          title="Add Folder Path"
          initial="/ps5-games"
          urlMode
          onConfirm={(val) => {
            if (val) toggleFolder(val);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </FocusScope>
  );
}
