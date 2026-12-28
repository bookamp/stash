import { Text, View, useIsFocused } from '@ps5-react/core';

export function ShineBorder({ radius = 12, outerOffset = -3 }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
      }}
    >
      <View
        style={{
          position: 'absolute',
          top: outerOffset,
          right: outerOffset,
          bottom: outerOffset,
          left: outerOffset,
          borderRadius: radius >= 900 ? 999 : radius + Math.abs(outerOffset),
          borderWidth: 2,
          borderColor: '#38bdf866',
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          borderRadius: radius,
          borderWidth: 3,
          borderColor: '#f8fafc',
        }}
      />
    </View>
  );
}

export function FocusRing({ radius = 999, offset = -4 }) {
  const focused = useIsFocused();
  if (!focused) return null;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: offset,
        right: offset,
        bottom: offset,
        left: offset,
      }}
    >
      <ShineBorder radius={radius} outerOffset={-2} />
    </View>
  );
}

export function PlatformPill({ platform = 'ps5' }) {
  const isPs4 = String(platform || '').toLowerCase() === 'ps4';
  return (
    <View
      style={{
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 999,
        backgroundColor: isPs4 ? '#07162ce6' : '#f8fafc',
        borderWidth: 1,
        borderColor: isPs4 ? '#38bdf888' : '#f8fafc',
      }}
    >
      <Text
        style={{
          fontFamily: 'Inter-Regular',
          fontSize: 13,
          color: isPs4 ? '#bae6fd' : '#020b18',
        }}
      >
        {isPs4 ? 'PS4' : 'PS5'}
      </Text>
    </View>
  );
}
