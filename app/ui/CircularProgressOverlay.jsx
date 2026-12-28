import { Circle, Path, Svg, Text, View } from '@ps5-react/core';

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx, cy, r, startAngle, endAngle) {
  const span = Math.min(359.85, Math.max(1, endAngle - startAngle));
  const start = polarToCartesian(cx, cy, r, startAngle + span);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = span <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function CircularProgressOverlay({ percent = 0, label = 'Sending', size = 256 }) {
  const pct = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 16;
  const angle = (pct / 100) * 360;

  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        borderRadius: size / 2,
        backgroundColor: '#020c1aad',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
        }}
      >
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Circle cx={cx} cy={cy} r={r} fill="none" stroke="#94c5ff38" strokeWidth={7} />
          {pct >= 100 ? (
            <Circle cx={cx} cy={cy} r={r} fill="none" stroke="#34d399" strokeWidth={7} />
          ) : pct > 0 ? (
            <Path
              d={describeArc(cx, cy, r, 0, angle)}
              fill="none"
              stroke="#38bdf8"
              strokeWidth={7}
              strokeLinecap="round"
            />
          ) : null}
        </Svg>
      </View>

      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 36, color: '#f8fafc' }}>
        {pct}%
      </Text>
      <Text style={{ fontFamily: 'Inter-Regular', fontSize: 15, color: '#bae6fd', marginTop: 2 }}>
        {label}
      </Text>
    </View>
  );
}
