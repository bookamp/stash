import { useState } from 'react';
import { FocusScope, Text, View, useIsFocused } from '@ps5-react/core';
import { formatBytes } from '../state/ps5upload-client.js';
import { requiredInstallBytes } from '../state/console-ops.js';
import { Cover } from './Cover.jsx';
import { CircularProgressOverlay } from './CircularProgressOverlay.jsx';
import { Icon } from './Icon.jsx';
import { ButtonGlyph } from './ButtonHints.jsx';
import { FocusRing, PlatformPill } from './FocusChrome.jsx';
import { colors } from './colors.js';

function PillButtonInner({ label, icon, button, variant }) {
  const focused = useIsFocused();
  const ink =
    variant === 'primary' || variant === 'danger'
      ? '#ffffff'
      : variant === 'ghost' && !focused
        ? colors.muted
        : colors.fg;
  return (
    <>
      <FocusRing radius={999} offset={-4} />
      {icon ? <Icon name={icon} size={18} color={ink} /> : null}
      {button ? <ButtonGlyph button={button} size={20} /> : null}
      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 19, color: ink }}>{label}</Text>
    </>
  );
}

function PillButton({ label, icon, button, variant = 'secondary', disabled = false, autoFocus, onPress }) {
  return (
    <View
      focusable
      autoFocus={autoFocus}
      onPress={onPress}
      style={({ focused }) => {
        let bg = colors.surface2;
        if (disabled) bg = '#1e1b26';
        else if (variant === 'primary') bg = focused ? colors.blueHover : colors.blue;
        else if (variant === 'danger') bg = focused ? '#dc2626' : '#b91c1c';
        else if (variant === 'warn') bg = focused ? '#78350f' : colors.surface2;
        else bg = focused ? colors.surface3 : colors.surface2;
        return {
          position: 'relative',
          height: 54,
          paddingHorizontal: 26,
          borderRadius: 999,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          backgroundColor: bg,
          ...(disabled ? { borderWidth: 1, borderColor: '#7f1d1d' } : {}),
        };
      }}
    >
      <PillButtonInner label={label} icon={icon} button={button} variant={disabled ? 'ghost' : variant} />
    </View>
  );
}

function DriveRow({ drive, tooSmall = false, autoFocus, onPress }) {
  return (
    <View
      focusable
      autoFocus={autoFocus}
      onPress={onPress}
      style={({ focused }) => ({
        position: 'relative',
        paddingHorizontal: 22,
        paddingVertical: 18,
        borderRadius: 14,
        backgroundColor: tooSmall ? '#1c1018' : focused ? colors.surface3 : colors.surface2,
        borderWidth: tooSmall ? 1 : 0,
        borderColor: '#7f1d1d',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      })}
    >
      <FocusRing radius={14} offset={-4} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Icon name="hardDrive" size={22} color={tooSmall ? colors.danger : colors.fg} />
        <Text style={{ fontFamily: 'Inter-Regular', fontSize: 20, color: tooSmall ? colors.muted : colors.fg }}>
          {drive.label}
        </Text>
      </View>
      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 17, color: tooSmall ? colors.danger : colors.muted }}>
        {drive.freeBytes
          ? `${formatBytes(drive.freeBytes)} free${tooSmall ? ' (Too small)' : ''}`
          : drive.root}
      </Text>
    </View>
  );
}

export function GameDetailModal({
  item,
  coverSources,
  installedInfo,
  saveInfo,
  drives,
  activeJob,
  uninstallState,
  onInstall,
  onCancelInstall,
  onUninstall,
  onDismissError,
  onClose,
}) {
  const [step, setStep] = useState('main'); // 'main' | 'pick-drive' | 'confirm-wipe'
  const [cancelling, setCancelling] = useState(false);
  const [spaceError, setSpaceError] = useState('');

  const isInstalled = Boolean(installedInfo);
  const saveCount = saveInfo?.profiles?.length || 0;
  const activeTransfer = activeJob && !activeJob.done && !activeJob.error ? activeJob : null;
  const jobError = activeJob?.error || uninstallState?.error || '';
  const progressState = uninstallState || activeTransfer;

  const requiredBytes = requiredInstallBytes(item);
  const driveFits = (d) => !d?.freeBytes || requiredBytes <= 0 || requiredBytes <= d.freeBytes;
  const anyDriveFits = drives.some(driveFits);

  const triggerCancel = async () => {
    if (!activeTransfer || cancelling) return;
    setCancelling(true);
    try {
      await onCancelInstall?.(activeTransfer);
    } finally {
      setCancelling(false);
    }
  };

  const tryInstallToDrive = (drive) => {
    if (!driveFits(drive)) {
      setSpaceError(
        `Not enough space on ${drive.label}: requires ${formatBytes(requiredBytes)}, only ${formatBytes(drive.freeBytes)} free.`,
      );
      return;
    }
    setSpaceError('');
    onInstall(drive.root);
  };

  const startInstall = () => {
    if (!anyDriveFits) {
      const target = drives[0];
      setSpaceError(
        `Not enough storage space: requires ${formatBytes(requiredBytes)}, only ${formatBytes(target?.freeBytes || 0)} free.`,
      );
      return;
    }
    if (drives.length > 1) {
      setSpaceError('');
      setStep('pick-drive');
    } else {
      tryInstallToDrive(drives[0] || { root: '/data', label: 'Internal Storage (/data)', freeBytes: 0 });
    }
  };

  return (
    <FocusScope
      trap
      autoFocus
      onBack={() => {
        if (uninstallState && !uninstallState.error) return true;
        if (step !== 'main') {
          setStep('main');
          return true;
        }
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
          backgroundColor: '#020b18e8',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: 1040,
            backgroundColor: colors.surfaceSolid,
            borderRadius: 24,
            borderWidth: 1,
            borderColor: colors.line,
            padding: 36,
            gap: 28,
          }}
        >
          <View style={{ flexDirection: 'row', gap: 28, alignItems: 'center' }}>
            <View style={{ position: 'relative', width: 236, height: 236, borderRadius: 118, roundedClip: true }}>
              <Cover
                sources={coverSources}
                titleId={item.titleId}
                title={item.title}
                format={item.format}
                width={236}
                height={236}
                borderRadius={118}
              />
              {activeTransfer ? (
                <CircularProgressOverlay
                  percent={activeTransfer.percent}
                  label={activeTransfer.label || 'Sending'}
                  size={236}
                />
              ) : null}
            </View>

            <View style={{ flex: 1, gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <PlatformPill platform={item.platform} />
                <View style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.surface2 }}>
                  <Text style={{ fontFamily: 'Inter-Regular', fontSize: 15, color: colors.fg }}>{item.titleId}</Text>
                </View>
                <View style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.surface2 }}>
                  <Text style={{ fontFamily: 'Inter-Regular', fontSize: 15, color: colors.fg }}>{item.format}</Text>
                </View>
                <View style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.surface2 }}>
                  <Text style={{ fontFamily: 'Inter-Regular', fontSize: 15, color: colors.fg }}>{formatBytes(item.size)}</Text>
                </View>
                {isInstalled ? (
                  <View
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 4,
                      borderRadius: 999,
                      backgroundColor: '#052e16',
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Icon name="check" size={14} color={colors.mint} />
                    <Text style={{ fontFamily: 'Inter-Regular', fontSize: 15, color: colors.mint }}>
                      Installed{installedInfo?.version ? ` v${installedInfo.version}` : ''}
                    </Text>
                  </View>
                ) : (
                  <View style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.surface2 }}>
                    <Text style={{ fontFamily: 'Inter-Regular', fontSize: 15, color: colors.muted }}>Not Installed</Text>
                  </View>
                )}
              </View>

              <Text style={{ fontFamily: 'Inter-Regular', fontSize: 34, color: colors.fg }} numberOfLines={2}>
                {item.title}
              </Text>

              <View style={{ gap: 4 }}>
                <Text style={{ fontFamily: 'Inter-Regular', fontSize: 16, color: colors.muted }} numberOfLines={2}>
                  Source File: {item.path}
                </Text>
                {installedInfo?.sourcePath ? (
                  <Text style={{ fontFamily: 'Inter-Regular', fontSize: 16, color: colors.subtle }} numberOfLines={1}>
                    PS5 Mount: {installedInfo.sourcePath}
                  </Text>
                ) : null}
              </View>

              <View style={{ flexDirection: 'row', gap: 22 }}>
                {item.requiredFirmware ? (
                  <Text style={{ fontFamily: 'Inter-Regular', fontSize: 16, color: colors.subtle }}>
                    Min Firmware: {item.requiredFirmware}
                  </Text>
                ) : null}
                <Text style={{ fontFamily: 'Inter-Regular', fontSize: 16, color: colors.subtle }}>
                  Saves: {saveCount > 0 ? `Found (${saveCount} ${saveCount === 1 ? 'profile' : 'profiles'})` : 'None detected'}
                </Text>
              </View>
            </View>
          </View>

          {jobError ? (
            <View style={{ gap: 14, backgroundColor: '#1f0c10', padding: 22, borderRadius: 16, borderWidth: 1, borderColor: '#7f1d1d' }}>
              <Text style={{ fontFamily: 'Inter-Regular', fontSize: 18, color: colors.danger }}>{jobError}</Text>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <PillButton
                  label="Dismiss"
                  icon="x"
                  autoFocus
                  onPress={() => {
                    onDismissError?.();
                    onClose();
                  }}
                />
              </View>
            </View>
          ) : progressState ? (
            <View style={{ gap: 16, backgroundColor: colors.canvas, padding: 22, borderRadius: 16, borderWidth: 1, borderColor: colors.line }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontFamily: 'Inter-Regular', fontSize: 20, color: colors.fg }}>{progressState.message}</Text>
                <Text style={{ fontFamily: 'Inter-Regular', fontSize: 18, color: colors.blueHover }}>
                  {Math.round(progressState.percent || 0)}%
                </Text>
              </View>
              <View style={{ width: '100%', height: 10, borderRadius: 999, backgroundColor: colors.surface2, overflow: 'hidden' }}>
                <View
                  style={{
                    width: `${Math.max(2, Math.min(100, progressState.percent || 0))}%`,
                    height: 10,
                    backgroundColor: colors.blue,
                  }}
                />
              </View>
              {activeTransfer ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, gap: 12 }}>
                  <Text style={{ fontFamily: 'Inter-Regular', fontSize: 15, color: colors.subtle, flex: 1 }}>
                    Runs in background while browsing or playing another game.
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <PillButton
                      label={cancelling ? 'Cancelling...' : 'Cancel Install'}
                      icon="x"
                      variant="danger"
                      onPress={triggerCancel}
                    />
                    <PillButton label="Continue in Background" variant="primary" autoFocus onPress={onClose} />
                  </View>
                </View>
              ) : null}
            </View>
          ) : step === 'pick-drive' ? (
            <View style={{ gap: 14 }}>
              <Text style={{ fontFamily: 'Inter-Regular', fontSize: 24, color: colors.fg }}>Select PS5 Storage Drive</Text>
              {spaceError ? (
                <Text style={{ fontFamily: 'Inter-Regular', fontSize: 16, color: colors.danger }}>{spaceError}</Text>
              ) : null}
              <View style={{ gap: 10 }}>
                {drives.map((d, idx) => (
                  <DriveRow
                    key={d.root}
                    drive={d}
                    tooSmall={!driveFits(d)}
                    autoFocus={idx === 0}
                    onPress={() => tryInstallToDrive(d)}
                  />
                ))}
              </View>
              <View style={{ flexDirection: 'row' }}>
                <PillButton label="Back" button="circle" variant="ghost" onPress={() => setStep('main')} />
              </View>
            </View>
          ) : step === 'confirm-wipe' ? (
            <View style={{ gap: 16, backgroundColor: '#1f0c10', padding: 24, borderRadius: 16, borderWidth: 1, borderColor: '#7f1d1d' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Icon name="alert" size={24} color={colors.danger} />
                <Text style={{ fontFamily: 'Inter-Regular', fontSize: 24, color: colors.fg }}>
                  Delete Game and All PS5 Saves?
                </Text>
              </View>
              <Text style={{ fontFamily: 'Inter-Regular', fontSize: 19, color: colors.muted }}>
                Uninstalls {item.title} from the PS5 and permanently deletes saves across{' '}
                {saveCount > 0 ? `${saveCount} user profile(s)` : 'all local user profiles'}. Your source file is untouched.
              </Text>
              <View style={{ flexDirection: 'row', gap: 14 }}>
                <PillButton label="Wipe Game & Saves" icon="trash" variant="danger" autoFocus onPress={() => onUninstall(true)} />
                <PillButton label="Cancel" button="circle" onPress={() => setStep('main')} />
              </View>
            </View>
          ) : (
            <View style={{ gap: 14 }}>
              {!anyDriveFits || spaceError ? (
                <View
                  style={{
                    paddingHorizontal: 18,
                    paddingVertical: 12,
                    borderRadius: 12,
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
                    {spaceError ||
                      `Insufficient space: requires ${formatBytes(requiredBytes)}, only ${formatBytes(drives[0]?.freeBytes || 0)} free.`}
                  </Text>
                </View>
              ) : null}

              <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                <PillButton
                  label={
                    !anyDriveFits
                      ? 'Insufficient Storage'
                      : isInstalled
                        ? 'Reinstall'
                        : 'Install to PS5'
                  }
                  icon={!anyDriveFits ? 'alert' : 'download'}
                  variant={anyDriveFits ? 'primary' : 'secondary'}
                  disabled={!anyDriveFits}
                  autoFocus
                  onPress={startInstall}
                />

                {isInstalled ? (
                  <>
                    <PillButton
                      label="Uninstall (Keep Saves)"
                      icon="shield"
                      variant="warn"
                      onPress={() => onUninstall(false)}
                    />
                    <PillButton
                      label="Uninstall + Delete Saves"
                      icon="trash"
                      variant="danger"
                      onPress={() => setStep('confirm-wipe')}
                    />
                  </>
                ) : null}

                <PillButton label="Close" button="circle" variant="ghost" onPress={onClose} />
              </View>
            </View>
          )}
        </View>
      </View>
    </FocusScope>
  );
}
