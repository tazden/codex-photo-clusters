import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText, ThemedView } from '@/components/Themed';
import { useClusters } from '@/contexts/ClustersContext';
import { formatClusterSubtitle, formatClusterTitle, formatLocation } from '@/lib/clustering';
import { useI18n } from '@/contexts/I18nContext';

const SPACING = 6;
const screenWidth = Dimensions.get('window').width;
const tileSize = (screenWidth - SPACING * 6) / 3;

export default function ClusterDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const { clusters, mode } = useClusters();
  const { t, locale } = useI18n();

  const clusterId = Array.isArray(id) ? id[0] : id;
  const cluster = useMemo(
    () => clusters.find((item) => item.id === clusterId),
    [clusters, clusterId]
  );

  if (!cluster) {
    return (
      <ThemedView style={styles.container}>
        <ThemedText style={styles.empty}>{t('clusterNotFound')}</ThemedText>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.summary}>
          <ThemedText type="title">
            {formatClusterTitle(cluster, locale, mode !== 'time')}
          </ThemedText>
          <ThemedText style={styles.subtitle}>
            {formatClusterSubtitle(cluster, locale, mode !== 'time')}
          </ThemedText>
          <ThemedText style={styles.meta}>
            {t('duration')}: {formatDuration(cluster.start, cluster.end)} |{' '}
            {mode === 'time'
              ? t('noGps')
              : cluster.center
              ? `Area radius ~${Math.round(cluster.radiusMeters)}m`
              : t('noGps')}
          </ThemedText>
          {cluster.center ? (
            mode !== 'time' ? (
              <ThemedText style={styles.meta}>
                {t('center')}: {formatLocation(cluster.center)}
              </ThemedText>
            ) : null
          ) : null}
        </View>

        <View style={styles.grid}>
          {cluster.assets.map((item, index) => (
            <SafeTile
              key={item.id}
              id={item.id}
              uri={item.localUri ?? item.uri}
              fallbackUri={item.originalUri ?? null}
              style={[
                styles.tile,
                { marginRight: (index + 1) % 3 === 0 ? 0 : SPACING, marginBottom: SPACING },
              ]}
            />
          ))}
        </View>
      </ScrollView>
    </ThemedView>
  );
}

function formatDuration(start: number, end: number) {
  const diffHours = Math.max(1, Math.round((end - start) / (60 * 60 * 1000)));
  if (diffHours < 24) return `${diffHours}h span`;
  const days = Math.round(diffHours / 24);
  return `${days}d span`;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: SPACING * 2,
  },
  scroll: {
    paddingBottom: 24,
  },
  summary: {
    marginBottom: 12,
  },
  subtitle: {
    color: '#6b7280',
    marginTop: 2,
  },
  meta: {
    color: '#6b7280',
    fontSize: 13,
    marginTop: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tile: {
    width: tileSize,
    height: tileSize,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
  },
  missing: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f3f4f6',
  },
  missingLabel: {
    color: '#9ca3af',
    fontSize: 10,
    paddingHorizontal: 4,
    textAlign: 'center',
  },
  empty: {
    textAlign: 'center',
    marginTop: 32,
  },
});

function SafeTile({
  id,
  uri,
  fallbackUri,
  style,
}: {
  id?: string;
  uri?: string | null;
  fallbackUri?: string | null;
  style: any;
}) {
  const [index, setIndex] = useState(0);
  const warned = useRef(false);
  const candidates = useMemo(
    () => Array.from(new Set([uri, fallbackUri].filter((u): u is string => !!u))),
    [uri, fallbackUri]
  );
  const exhausted = !candidates.length || index >= candidates.length;

  useEffect(() => {
    setIndex(0);
    warned.current = false;
  }, [id, uri, fallbackUri]);

  if (exhausted) {
    return (
      <View style={[style, styles.missing]}>
        <ThemedText style={styles.missingLabel}>No preview</ThemedText>
      </View>
    );
  }

  const current = candidates[index];
  return (
    <Image
      source={{ uri: current }}
      style={style}
      contentFit="cover"
      transition={120}
      cachePolicy="memory-disk"
      onError={() => {
        if (!warned.current) {
          console.warn('Tile failed', { id, tried: current, candidates });
          warned.current = true;
        }
        setIndex((i) => i + 1);
      }}
    />
  );
}
