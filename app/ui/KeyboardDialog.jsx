import { useState } from 'react';
import { FocusScope, Text, View, useIsFocused } from '@ps5-react/core';
import { colors } from './colors.js';
import { FocusRing } from './FocusChrome.jsx';
import { ButtonGlyph } from './ButtonHints.jsx';
import { Icon } from './Icon.jsx';

const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('');
const URL_EXTRA = ':/._-?=&%+#@'.split('');
const SYMBOLS = '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~'.split('');

function KeyInner({ label }) {
  const focused = useIsFocused();
  return (
    <>
      <FocusRing radius={10} offset={-3} />
      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 20, color: focused ? '#000000' : colors.fg }}>
        {label}
      </Text>
    </>
  );
}

function KeyButton({ label, onPress, autoFocus, width = 56, height = 52 }) {
  return (
    <View
      focusable
      autoFocus={autoFocus}
      onPress={onPress}
      style={({ focused }) => ({
        position: 'relative',
        width,
        height,
        borderRadius: 10,
        backgroundColor: focused ? '#ffffff' : colors.surface2,
        alignItems: 'center',
        justifyContent: 'center',
      })}
    >
      <KeyInner label={label} />
    </View>
  );
}

function ActionKeyInner({ label, icon, button, primary }) {
  const focused = useIsFocused();
  const ink = primary ? '#ffffff' : focused ? colors.fg : colors.muted;
  return (
    <>
      <FocusRing radius={12} offset={-4} />
      {icon ? <Icon name={icon} size={18} color={ink} /> : null}
      {button ? <ButtonGlyph button={button} size={20} /> : null}
      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 19, color: ink }}>{label}</Text>
    </>
  );
}

function ActionKey({ label, icon, button, primary, onPress }) {
  return (
    <View
      focusable
      onPress={onPress}
      style={({ focused }) => ({
        position: 'relative',
        height: 52,
        borderRadius: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        backgroundColor: primary ? (focused ? colors.blueHover : colors.blue) : focused ? colors.surface3 : colors.surface2,
      })}
    >
      <ActionKeyInner label={label} icon={icon} button={button} primary={primary} />
    </View>
  );
}

export function KeyboardDialog({ title, initial = '', urlMode = false, onConfirm, onClose }) {
  const [value, setValue] = useState(initial);
  const [upper, setUpper] = useState(false);
  const [symbols, setSymbols] = useState(false);

  const chars = symbols ? SYMBOLS : urlMode ? [...ALPHA, ...URL_EXTRA] : ALPHA;

  const pressKey = (ch) => {
    if (ch === 'BACKSPACE') setValue((v) => v.slice(0, -1));
    else if (ch === 'CLEAR') setValue('');
    else if (ch === 'SPACE') setValue((v) => `${v} `);
    else setValue((v) => `${v}${ch}`);
  };

  return (
    <FocusScope
      trap
      autoFocus
      onBack={() => {
        onClose();
        return true;
      }}
      onAction={(action) => {
        if (action === 'square') {
          pressKey('BACKSPACE');
          return true;
        }
        if (action === 'triangle') {
          pressKey('SPACE');
          return true;
        }
        if (action === 'r2') {
          onConfirm(value.trim());
          return true;
        }
        return false;
      }}
    >
      <View
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          zIndex: 60,
          backgroundColor: '#020b18eb',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: 1020,
            backgroundColor: colors.surfaceSolid,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: colors.line,
            padding: 32,
            gap: 20,
          }}
        >
          <Text style={{ fontFamily: 'Inter-Regular', fontSize: 26, color: colors.fg }}>{title}</Text>
          <View
            style={{
              backgroundColor: colors.surface2,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: colors.line,
              paddingHorizontal: 18,
              paddingVertical: 14,
            }}
          >
            <Text style={{ fontFamily: 'Inter-Regular', fontSize: 22, color: value ? colors.fg : colors.subtle }} numberOfLines={2}>
              {value || 'Type here...'}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 24 }}>
            <View style={{ width: 616, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {chars.map((ch, idx) => {
                const shown = !symbols && !upper ? ch.toLowerCase() : ch;
                return <KeyButton key={`${ch}-${idx}`} label={shown} autoFocus={idx === 0} onPress={() => pressKey(shown)} />;
              })}
            </View>

            <View style={{ flex: 1, gap: 10 }}>
              <ActionKey label={upper ? 'Case: UPPER' : 'Case: lower'} onPress={() => setUpper((u) => !u)} />
              <ActionKey label={symbols ? 'Letters' : 'Symbols'} onPress={() => setSymbols((s) => !s)} />
              <ActionKey label="Space" button="triangle" onPress={() => pressKey('SPACE')} />
              <ActionKey label="Backspace" button="square" onPress={() => pressKey('BACKSPACE')} />
              <ActionKey label="Clear" onPress={() => pressKey('CLEAR')} />
              <ActionKey label="Confirm" button="r2" primary onPress={() => onConfirm(value.trim())} />
              <ActionKey label="Cancel" button="circle" onPress={onClose} />
            </View>
          </View>
        </View>
      </View>
    </FocusScope>
  );
}
