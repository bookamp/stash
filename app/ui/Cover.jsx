import { useEffect, useMemo, useState } from 'react';
import { Image, Text, View } from '@ps5-react/core';
import { Icon } from './Icon.jsx';
import { colors } from './colors.js';

const TRANSIENT = /registry is full/;

const DISC_THEMES = [
  { bg: '#0c3547', icon: '#38bdf8' },
  { bg: '#172e66', icon: '#60a5fa' },
  { bg: '#0a3d31', icon: '#34d399' },
  { bg: '#2f1a5c', icon: '#c4b5fd' },
  { bg: '#4d1428', icon: '#fb7185' },
  { bg: '#4a2c0a', icon: '#fbbf24' },
  { bg: '#0b3d3c', icon: '#2dd4bf' },
  { bg: '#451454', icon: '#e879f9' },
  { bg: '#4c1e0c', icon: '#fb923c' },
  { bg: '#1f235c', icon: '#818cf8' },
];

function discThemeFor(titleId) {
  const id = String(titleId || '').toUpperCase();
  if (!id || id === 'UNKNOWN') {
    return { bg: '#07162c', icon: '#38bdf866' };
  }
  const numMatch = /(\d{2,})$/.exec(id);
  if (numMatch) {
    const n = parseInt(numMatch[1], 10);
    if (Number.isFinite(n)) return DISC_THEMES[n % DISC_THEMES.length];
  }
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return DISC_THEMES[hash % DISC_THEMES.length];
}

function normalizeUrls(sources) {
  const out = [];
  const seen = new Set();
  for (const s of sources || []) {
    const url = typeof s === 'string' ? s.trim() : '';
    if (!url || !/^https?:\/\//i.test(url) || seen.has(url)) continue;
    seen.add(url);
    out.push(url);
  }
  return out;
}

export function Cover({
  sources,
  titleId = 'UNKNOWN',
  title = '',
  format = '',
  width = 240,
  height = 240,
  borderRadius = 12,
  roundedClip = false,
  resizeMode = 'cover',
}) {
  const urls = useMemo(() => normalizeUrls(sources), [sources]);
  const urlsKey = urls.join('|');
  const [idx, setIdx] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const theme = useMemo(() => discThemeFor(titleId), [titleId]);

  useEffect(() => {
    setIdx(0);
    setLoaded(false);
    setRetryCount(0);
  }, [urlsKey]);

  const currentUrl = urls[idx] || '';

  const onError = (event) => {
    const message = String(event?.message || '');
    if (TRANSIENT.test(message) && retryCount < 4) {
      setTimeout(() => setRetryCount((c) => c + 1), Math.min(1500, 220 * (1 << retryCount)));
      return;
    }
    if (idx + 1 < urls.length) {
      setIdx((i) => i + 1);
      setLoaded(false);
      setRetryCount(0);
    } else {
      setIdx(urls.length);
    }
  };

  return (
    <View
      style={{
        width,
        height,
        borderRadius,
        ...(roundedClip ? { roundedClip: true } : {}),
        overflow: 'hidden',
        backgroundColor: colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {!loaded ? (
        <View
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            borderRadius,
            backgroundColor: theme.bg,
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            gap: 10,
          }}
        >
          <Icon name="disc" size={48} color={theme.icon} strokeWidth={1.6} />
          <View style={{ alignItems: 'center', gap: 2 }}>
            <Text style={{ fontFamily: 'Inter-Regular', fontSize: 18, color: colors.fg }}>{titleId}</Text>
            {title ? (
              <Text style={{ fontFamily: 'Inter-Regular', fontSize: 14, color: colors.muted }} numberOfLines={1}>
                {format || title}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}

      {currentUrl ? (
        <Image
          key={`${currentUrl}-${retryCount}`}
          source={{ uri: currentUrl }}
          style={{ width, height, borderRadius, opacity: loaded ? 1 : 0 }}
          resizeMode={resizeMode}
          onLoad={() => setLoaded(true)}
          onError={onError}
        />
      ) : null}
    </View>
  );
}
