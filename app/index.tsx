import { Image } from 'expo-image';
import * as MediaLibrary from 'expo-media-library';
import { Link, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  PermissionsAndroid,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';

import { ThemedText, ThemedView } from '@/components/Themed';
import { useClusters } from '@/contexts/ClustersContext';
import {
  ClusterMode,
  formatClusterSubtitle,
  formatClusterTitle,
  formatLocation,
  PhotoCluster,
} from '@/lib/clustering';
import { loadLibraryAssets } from '@/lib/media';
import { useI18n } from '@/contexts/I18nContext';

export default function HomeScreen() {
  const router = useRouter();
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { t, lang, setLang, locale } = useI18n();

  const modes = useMemo(
    () => [
      { value: 'geo' as const, label: t('modeGeo') },
      { value: 'time' as const, label: t('modeTime') },
    ],
    [t]
  );

  const { clusters, setPreset, mode, setMode, setAssets, lastRefreshed, setLastRefreshed } =
    useClusters();

  // Fixed preset to balanced
  useEffect(() => {
    setPreset('balanced');
  }, [setPreset]);

  const refresh = useCallback(async () => {
    if (!permissionGranted) return;
    setLoading(true);
    setError(null);
    try {
      const assets = await loadLibraryAssets();
      setAssets(assets);
      setLastRefreshed(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errorLoad'));
    } finally {
      setLoading(false);
    }
  }, [permissionGranted, setAssets, setLastRefreshed, t]);

  const request = useCallback(async () => {
    try {
      const res = await MediaLibrary.requestPermissionsAsync();
      const granted = isPermissionGranted(res);
      if (granted) {
        setPermissionGranted(true);
        refresh();
        return;
      }
    } catch {
      // ignore
    }

    if (Platform.OS === 'android') {
      try {
        const perms = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES,
          PermissionsAndroid.PERMISSIONS.READ_MEDIA_VIDEO,
          PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
        ]);
        const granted =
          perms[PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES] === PermissionsAndroid.RESULTS.GRANTED ||
          perms[PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE] === PermissionsAndroid.RESULTS.GRANTED;
        setPermissionGranted(granted);
        if (granted) {
          refresh();
        }
      } catch {
        // ignore
      }
    }
  }, [refresh]);

  useEffect(() => {
    request();
  }, [request]);

  useEffect(() => {
    if (permissionGranted && !clusters.length && !loading) {
      refresh();
    }
  }, [permissionGranted, clusters.length, loading, refresh]);

  const renderCluster = ({ item }: { item: PhotoCluster }) => (
    <ClusterCard
      cluster={item}
      locale={locale}
      mode={mode}
      onPress={() => router.push(`/cluster/${item.id}`)}
    />
  );

  return (
    <ThemedView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTitles}>
          <ThemedText type="title">{t('photoClustersTitle')}</ThemedText>
          <ThemedText type="subtitle">{t('photoClustersSubtitle')}</ThemedText>
        </View>
        <View style={styles.headerRight}>
          <Pressable
            onPress={() => setLang(lang === 'en' ? 'ru' : 'en')}
            style={({ pressed }) => [styles.langSwitch, pressed && styles.pressed]}>
            <ThemedText style={styles.langLabel}>{lang === 'en' ? 'EN / RU' : 'RU / EN'}</ThemedText>
          </Pressable>
          <Link href="/modal" style={styles.infoLink}>
            <ThemedText type="link">{t('about')}</ThemedText>
          </Link>
        </View>
      </View>

      {!permissionGranted ? (
        <PermissionCallout onRequest={request} />
      ) : (
        <>
          <View style={styles.presetRow}>
            <View style={[styles.preset, styles.presetActive]}>
              <ThemedText style={[styles.presetLabel, styles.presetLabelActive]}>
                {t('presetBalanced')}
              </ThemedText>
              <ThemedText type="caption" style={[styles.presetNote, styles.presetLabelActive]}>
                {t('presetBalancedNote')}
              </ThemedText>
            </View>
          </View>

          <ModeSelector mode={mode} onChange={setMode} options={modes} />

          <View style={styles.metaRow}>
            <Pressable onPress={refresh} style={({ pressed }) => [styles.refresh, pressed && styles.pressed]}>
              <ThemedText type="link">{t('refresh')}</ThemedText>
            </Pressable>
            {lastRefreshed ? (
              <ThemedText type="caption">
                {t('updated')}{' '}
                {new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(lastRefreshed)}
              </ThemedText>
            ) : null}
          </View>
          {error ? <ThemedText style={styles.error}>{error}</ThemedText> : null}
          {loading && !clusters.length ? (
            <View style={styles.loader}>
              <ActivityIndicator />
              <ThemedText style={styles.loaderText}>{t('building')}</ThemedText>
            </View>
          ) : (
            <FlatList
              data={clusters}
              keyExtractor={(item) => item.id}
              renderItem={renderCluster}
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              contentContainerStyle={styles.listContent}
              refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}
              ListEmptyComponent={
                !loading ? <ThemedText style={styles.empty}>{t('noPhotos')}</ThemedText> : null
              }
            />
          )}
        </>
      )}
    </ThemedView>
  );
}

function ClusterCard({
  cluster,
  onPress,
  locale,
  mode,
}: {
  cluster: PhotoCluster;
  onPress: () => void;
  locale: string;
  mode: ClusterMode;
}) {
  const { t } = useI18n();
  const cover = useMemo(
    () =>
      cluster.assets.find((a) => !!a.localUri) ??
      cluster.assets.find((a) => !!a.uri) ??
      cluster.assets[0],
    [cluster.assets]
  );
  const title = useMemo(() => {
    if (mode === 'geo') {
      return cluster.center ? formatLocation(cluster.center) : t('noGps');
    }
    return formatClusterTitle(cluster, locale, mode !== 'time');
  }, [cluster.center, cluster, locale, mode, t]);
  const subtitle = useMemo(() => {
    if (mode === 'geo') {
      const count = `${cluster.assets.length} photo${cluster.assets.length === 1 ? '' : 's'}`;
      const radius = cluster.radiusMeters > 0 ? ` | ~${Math.round(cluster.radiusMeters)}m spread` : '';
      return `${count}${radius}`;
    }
    return formatClusterSubtitle(cluster, locale, mode !== 'time');
  }, [cluster, locale, mode]);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button">
      <SafeImage
        id={cover?.id}
        uri={cover?.localUri ?? cover?.uri}
        fallbackUri={cover?.originalUri ?? null}
        style={styles.cover}
      />
      <View style={styles.cardBody}>
        <ThemedText type="title" style={styles.cardTitle}>
          {title}
        </ThemedText>
        <ThemedText style={styles.cardSubtitle}>{subtitle}</ThemedText>
      </View>
    </Pressable>
  );
}

function ModeSelector({
  mode,
  onChange,
  options,
}: {
  mode: ClusterMode;
  onChange: (mode: ClusterMode) => void;
  options: { value: ClusterMode; label: string }[];
}) {
  return (
    <View style={styles.modeRow}>
      {options.map((option, index) => {
        const active = option.value === mode;
        return (
          <Pressable
            key={option.value}
            style={({ pressed }) => [
              styles.modeButton,
              index < options.length - 1 && styles.modeSpacing,
              active && styles.modeActive,
              pressed && styles.pressed,
            ]}
            onPress={() => onChange(option.value)}
            accessibilityRole="button">
            <ThemedText style={[styles.modeLabel, active && styles.modeLabelActive]}>
              {option.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

function PermissionCallout({ onRequest }: { onRequest: () => void }) {
  const { t } = useI18n();
  return (
    <View style={styles.permissionCard}>
      <ThemedText type="title">{t('allowAccessTitle')}</ThemedText>
      <ThemedText style={styles.permissionText}>{t('allowAccessBody')}</ThemedText>
      <Pressable onPress={onRequest} style={({ pressed }) => [styles.requestBtn, pressed && styles.pressed]}>
        <ThemedText style={styles.requestBtnLabel}>{t('allowAccessButton')}</ThemedText>
      </Pressable>
    </View>
  );
}

function isPermissionGranted(permission?: MediaLibrary.PermissionResponse | null) {
  return Boolean(
    permission?.granted ||
      permission?.status === MediaLibrary.PermissionStatus.LIMITED ||
      permission?.accessPrivileges === 'all'
  );
}

function SafeImage({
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

  const renderFallback = () => (
    <View style={[style, styles.missing]}>
      <ThemedText style={styles.missingLabel}>No preview</ThemedText>
    </View>
  );

  if (exhausted) {
    return renderFallback();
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
          console.warn('Image failed', { id, tried: current, candidates });
          warned.current = true;
        }
        setIndex((i) => i + 1);
      }}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 32,
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  headerTitles: {
    flexShrink: 1,
    minWidth: '50%',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  infoLink: {
    padding: 8,
  },
  langSwitch: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d6d6d6',
  },
  langLabel: {
    fontWeight: '600',
    fontSize: 12,
    color: '#0c6fc2',
  },
  presetRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  preset: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#d6d6d6',
    borderRadius: 12,
    padding: 12,
  },
  presetActive: {
    borderColor: '#2f95dc',
    backgroundColor: '#eaf4ff',
  },
  presetLabel: {
    fontWeight: '600',
    marginBottom: 2,
  },
  presetLabelActive: {
    color: '#0c6fc2',
  },
  presetNote: {
    color: '#6b7280',
  },
  modeRow: {
    flexDirection: 'row',
    marginBottom: 10,
  },
  modeButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#d6d6d6',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  modeSpacing: {
    marginRight: 8,
  },
  modeActive: {
    borderColor: '#0c6fc2',
    backgroundColor: '#eaf4ff',
  },
  modeLabel: {
    fontWeight: '600',
    fontSize: 12,
    color: '#1f2937',
  },
  modeLabelActive: {
    color: '#0c6fc2',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  refresh: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d6d6d6',
  },
  loader: {
    marginTop: 24,
    alignItems: 'center',
  },
  loaderText: {
    marginTop: 8,
    color: '#6b7280',
  },
  listContent: {
    paddingBottom: 32,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  cardBody: {
    padding: 12,
  },
  cardTitle: {
    fontSize: 16,
  },
  cardSubtitle: {
    color: '#6b7280',
    marginTop: 2,
  },
  cover: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: '#f3f4f6',
  },
  coverPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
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
  separator: {
    height: 12,
  },
  pressed: {
    opacity: 0.7,
  },
  empty: {
    textAlign: 'center',
    marginTop: 32,
    color: '#6b7280',
  },
  error: {
    color: '#b91c1c',
    marginBottom: 8,
  },
  permissionCard: {
    borderRadius: 14,
    padding: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  permissionText: {
    color: '#6b7280',
    marginVertical: 6,
  },
  requestBtn: {
    marginTop: 4,
    alignSelf: 'flex-start',
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: '#2f95dc',
    borderRadius: 10,
  },
  requestBtnLabel: {
    color: '#fff',
    fontWeight: '600',
  },
});

