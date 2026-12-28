import { Path, Svg, Text, View } from '@ps5-react/core';
import { colors } from './colors.js';

const FACES = {
  cross: ['M7 7 17 17', 'M17 7 7 17'],
  circle: ['M18 12a6 6 0 1 1-12 0a6 6 0 1 1 12 0'],
  triangle: ['M12 6 18.5 17H5.5Z'],
  square: ['M6.5 6.5h11v11h-11Z'],
};

const CAPS = {
  l1: ['L1'],
  r1: ['R1'],
  l2: ['L2'],
  r2: ['R2'],
  l1r1: ['L1', 'R1'],
  options: ['OPTIONS'],
};

export function ButtonGlyph({ button, size = 24 }) {
  if (FACES[button]) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M23 12a11 11 0 1 1-22 0a11 11 0 1 1 22 0" fill={colors.surface2} />
        {FACES[button].map((d) => (
          <Path
            key={d}
            d={d}
            fill="none"
            stroke={colors.fg}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </Svg>
    );
  }
  const labels = CAPS[button] || [String(button || '').toUpperCase()];
  return (
    <View style={{ flexDirection: 'row', gap: 5 }}>
      {labels.map((cap) => (
        <View
          key={cap}
          style={{
            height: size,
            minWidth: 28,
            paddingHorizontal: 8,
            borderRadius: 6,
            backgroundColor: colors.surface2,
            borderWidth: 1,
            borderColor: colors.line,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontFamily: 'Inter-Regular', fontSize: 13, color: colors.fg }}>{cap}</Text>
        </View>
      ))}
    </View>
  );
}

export function ButtonHints({ hints }) {
  return (
    <View
      style={{
        height: 52,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 28,
      }}
    >
      {hints.map(({ button, label }) => (
        <View key={`${button}-${label}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <ButtonGlyph button={button} size={22} />
          <Text style={{ fontFamily: 'Inter-Regular', fontSize: 16, color: colors.muted }}>{label}</Text>
        </View>
      ))}
    </View>
  );
}
