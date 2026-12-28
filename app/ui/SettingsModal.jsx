import { useCallback, useEffect, useRef, useState } from 'react';
import { FocusScope, ScrollView, Text, View, useIsFocused } from '@ps5-react/core';
import { fetchStorageRoots, listSubfolders, testConnection } from '../state/ps5upload-client.js';
import { normalizeScanDirs } from '../state/settings.js';
import { KeyboardDialog } from './KeyboardDialog.jsx';
import { Icon } from './Icon.jsx';
import { ButtonGlyph } from './ButtonHints.jsx';
import { FocusRing } from './FocusChrome.jsx';
import { colors } from './colors.js';

function PillInner({ label, icon, button, variant }) {
  const focused = useIsFocused();
  const ink = variant === 'primary' || variant === 'mint' ? '#ffffff' : focused ? colors.fg : colors.muted;
  return (
    <>
      <FocusRing radius={999} offset={-4} />
      {icon ? <Icon name={icon} size={17} color={ink} /> : null}
      {button ? <ButtonGlyph button={button} size={19} /> : null}
      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 17, color: ink }}>{label}</Text>
    </>
  );
}

function Pill({ label, icon, button, variant = 'secondary', autoFocus, onPress }) {
  return (
    <View
      focusable
      autoFocus={autoFocus}
      onPress={onPress}
      style={({ focused }) => {
        let bg = colors.surface2;
        if (variant === 'primary') bg = focused ? colors.blueHover : colors.blue;
        else if (variant === 'mint') bg = '#065f46';
        else bg = focused ? colors.surface3 : colors.surface2;
        return {
          position: 'relative',
          height: 44,
          paddingHorizontal: 20,
          borderRadius: 999,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          backgroundColor: bg,
        };
      }}
    >
      <PillInner label={label} icon={icon} button={button} variant={variant} />
    </View>
  );
}

function InputField({ label, value, autoFocus, width, onPress }) {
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
        paddingVertical: 12,
        borderRadius: 14,
        backgroundColor: focused ? colors.surface3 : colors.surface2,
        gap: 3,
      })}
    >
      <FocusRing radius={14} offset={-4} />
      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 14, color: colors.subtle }}>{label}</Text>
      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 19, color: colors.fg }} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export function SettingsModal({ settings, availableRoots, onSave, onRescan, onClose }) {
  const [draft, setDraft] = useState(() => ({
    ...settings,
    scanDirs: normalizeScanDirs(settings.scanDirs),
  }));
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(null); // null | 'url' | 'addr' | 'custom-dir'

  const [roots, setRoots] = useState(() => availableRoots || []);
  const [browsePath, setBrowsePath] = useState('');
  const [subfolders, setSubfolders] = useState([]);
  const [dirPackageCount, setDirPackageCount] = useState(0);
  const [browsing, setBrowsing] = useState(false);
  const dirCacheRef = useRef(new Map());

  const loadFolder = useCallback(
    async (targetPath) => {
      setBrowsing(true);
      try {
        if (!targetPath) {
          const r = roots.length ? roots : await fetchStorageRoots(draft.ps5uploadUrl).catch(() => []);
          setRoots(r);
          setBrowsePath('');
          setSubfolders(r.map((p) => ({ name: p, path: p })));
          setDirPackageCount(0);
        } else {
          const cacheKey = `${draft.ps5uploadUrl}|${targetPath}`;
          let res = dirCacheRef.current.get(cacheKey);
          if (!res) {
            res = await listSubfolders(draft.ps5uploadUrl, targetPath);
            dirCacheRef.current.set(cacheKey, res);
          }
          setBrowsePath(targetPath);
          setSubfolders(res.dirs);
          setDirPackageCount(res.packageCount);
        }
      } catch (err) {
        setStatus(`Browse failed: ${err.message}`);
      } finally {
        setBrowsing(false);
      }
    },
    [draft.ps5uploadUrl, roots],
  );

  useEffect(() => {
    void loadFolder('');
  }, []);

  const isSelected = (path) => draft.scanDirs.some((d) => d.path === path);

  const addOrToggleFolder = (path, recursive = true) => {
    const clean = String(path || '').trim().replace(/\/+$/, '');
    if (!clean || !clean.startsWith('/')) return;
    setDraft((d) => {
      const exists = d.scanDirs.find((x) => x.path === clean);
      if (exists) {
        if (d.scanDirs.length <= 1) return d;
        return { ...d, scanDirs: d.scanDirs.filter((x) => x.path !== clean) };
      }
      return { ...d, scanDirs: [...d.scanDirs, { path: clean, recursive }] };
    });
  };

  const toggleRecursive = (path) => {
    setDraft((d) => ({
      ...d,
      scanDirs: d.scanDirs.map((x) => (x.path === path ? { ...x, recursive: !x.recursive } : x)),
    }));
  };

  const removeFolder = (path) => {
    setDraft((d) => {
      if (d.scanDirs.length <= 1) {
        setStatus('Keep at least one scan folder selected.');
        return d;
      }
      return { ...d, scanDirs: d.scanDirs.filter((x) => x.path !== path) };
    });
  };

  const goUp = () => {
    if (!browsePath || roots.includes(browsePath)) {
      void loadFolder('');
      return;
    }
    const idx = browsePath.lastIndexOf('/');
    void loadFolder(idx > 0 ? browsePath.slice(0, idx) : '');
  };

  const runTest = async () => {
    setStatus('Testing connection to ps5upload...');
    dirCacheRef.current.clear();
    try {
      const res = await testConnection(draft.ps5uploadUrl);
      setRoots(res.roots || []);
      setStatus(`Connected to ps5upload v${res.version} (Default PS5: ${res.defaultConsole || 'auto'})`);
      if (!browsePath) {
        setSubfolders((res.roots || []).map((p) => ({ name: p, path: p })));
      }
    } catch (err) {
      setStatus(`Connection failed: ${err.message}`);
    }
  };

  return (
    <FocusScope
      trap
      autoFocus
      onBack={() => {
        if (editing) return false;
        onClose();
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
          zIndex: 40,
          backgroundColor: '#020b18eb',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: 1320,
            backgroundColor: colors.surfaceSolid,
            borderRadius: 24,
            borderWidth: 1,
            borderColor: colors.line,
            padding: 32,
            gap: 20,
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Icon name="settings" size={26} color={colors.fg} />
              <View style={{ gap: 2 }}>
                <Text style={{ fontFamily: 'Inter-Regular', fontSize: 30, color: colors.fg }}>Settings &amp; Folders</Text>
                <Text style={{ fontFamily: 'Inter-Regular', fontSize: 15, color: colors.subtle }}>
                  Requires ps5upload, kstuff, ShadowMount+, and elfldr (9021)
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pill label="Test Connection" icon="refresh" onPress={runTest} />
              <Pill label="Close" button="circle" onPress={onClose} />
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 14 }}>
            <InputField
              label="ps5upload Server URL (press Cross to edit)"
              value={draft.ps5uploadUrl}
              autoFocus
              onPress={() => setEditing('url')}
            />
            <InputField
              label="PS5 IP Override"
              value={draft.ps5Addr || 'Auto (from ps5upload)'}
              width={360}
              onPress={() => setEditing('addr')}
            />
          </View>

          {status ? (
            <View style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, backgroundColor: colors.canvas }}>
              <Text style={{ fontFamily: 'Inter-Regular', fontSize: 16, color: colors.mint }}>{status}</Text>
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 18, height: 400 }}>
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
                  Active Folders ({draft.scanDirs.length})
                </Text>
                <Pill label="Type Path" icon="plus" onPress={() => setEditing('custom-dir')} />
              </View>

              <ScrollView style={{ flex: 1 }}>
                <View style={{ gap: 10, paddingBottom: 8 }}>
                  {draft.scanDirs.map((dir) => (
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
                        <Icon name="folder" size={16} color={colors.muted} />
                        <Text style={{ fontFamily: 'Inter-Regular', fontSize: 16, color: colors.fg }} numberOfLines={1}>
                          {dir.path}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <Pill
                          label={dir.recursive ? 'Subfolders: On' : 'Top-Level Only'}
                          icon="layers"
                          variant={dir.recursive ? 'primary' : 'secondary'}
                          onPress={() => toggleRecursive(dir.path)}
                        />
                        <Pill label="Remove" icon="trash" onPress={() => removeFolder(dir.path)} />
                      </View>
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View>

            {/* RIGHT: BROWSE FOLDERS */}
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
                  {browsePath || 'Browse Folders'}
                </Text>
                {browsePath ? (
                  <Text style={{ fontFamily: 'Inter-Regular', fontSize: 15, color: colors.subtle }}>
                    {dirPackageCount} image(s)
                  </Text>
                ) : null}
              </View>

              {browsePath ? (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Pill label="Up" icon="arrowLeft" onPress={goUp} />
                  <Pill
                    label={isSelected(browsePath) ? 'Selected (Remove)' : 'Add This Folder'}
                    icon={isSelected(browsePath) ? 'check' : 'plus'}
                    variant={isSelected(browsePath) ? 'mint' : 'primary'}
                    onPress={() => addOrToggleFolder(browsePath, true)}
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
                    subfolders.map((folder) => {
                      const selected = isSelected(folder.path);
                      return (
                        <View key={folder.path} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                          <View
                            focusable
                            onPress={() => void loadFolder(folder.path)}
                            style={({ focused }) => ({
                              position: 'relative',
                              flex: 1,
                              paddingHorizontal: 16,
                              paddingVertical: 11,
                              borderRadius: 12,
                              backgroundColor: focused ? colors.surface3 : colors.surface,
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
                          <Pill
                            label={selected ? 'Added' : 'Add'}
                            icon={selected ? 'check' : 'plus'}
                            variant={selected ? 'mint' : 'secondary'}
                            onPress={() => addOrToggleFolder(folder.path, true)}
                          />
                        </View>
                      );
                    })
                  )}
                </View>
              </ScrollView>
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 14, justifyContent: 'flex-end' }}>
            <Pill
              label="Save"
              onPress={() => {
                onSave(draft);
                onClose();
              }}
            />
            <Pill
              label="Save & Rescan"
              icon="refresh"
              variant="primary"
              onPress={() => {
                onSave(draft);
                onClose();
                onRescan(draft);
              }}
            />
          </View>
        </View>

        {editing === 'url' ? (
          <KeyboardDialog
            title="Edit ps5upload URL"
            initial={draft.ps5uploadUrl}
            urlMode
            onConfirm={(val) => {
              if (val) setDraft((d) => ({ ...d, ps5uploadUrl: val }));
              setEditing(null);
            }}
            onClose={() => setEditing(null)}
          />
        ) : null}

        {editing === 'addr' ? (
          <KeyboardDialog
            title="PS5 Console IP (leave empty for Auto)"
            initial={draft.ps5Addr}
            urlMode
            onConfirm={(val) => {
              setDraft((d) => ({ ...d, ps5Addr: val }));
              setEditing(null);
            }}
            onClose={() => setEditing(null)}
          />
        ) : null}

        {editing === 'custom-dir' ? (
          <KeyboardDialog
            title="Add Folder / Subfolder Path"
            initial="/ps5-games"
            urlMode
            onConfirm={(val) => {
              addOrToggleFolder(val, true);
              setEditing(null);
            }}
            onClose={() => setEditing(null)}
          />
        ) : null}
      </View>
    </FocusScope>
  );
}
