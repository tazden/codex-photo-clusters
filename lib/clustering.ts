import type { Asset } from 'expo-media-library';

export type AssetLocation = { latitude: number; longitude: number };

export type ClusterPreset = 'tight' | 'balanced' | 'loose';
export type ClusterMode = 'hybrid' | 'time' | 'geo';

export type ClusterConfig = {
  maxTimeGapMs: number;
  locationJumpMeters: number;
  minGapBeforeLocationSplitMs: number;
  minClusterSize: number;
};

export type EnrichedAsset = Asset & {
  creationTime: number;
  location?: AssetLocation | null;
  localUri?: string | null;
  originalUri?: string | null;
};

export type PhotoCluster = {
  id: string;
  assets: EnrichedAsset[];
  start: number;
  end: number;
  center?: AssetLocation;
  radiusMeters: number;
};

const CLUSTER_PRESETS: Record<ClusterPreset, ClusterConfig> = {
  tight: {
    maxTimeGapMs: 2 * 60 * 60 * 1000, // 2h
    locationJumpMeters: 350,
    minGapBeforeLocationSplitMs: 20 * 60 * 1000,
    minClusterSize: 2,
  },
  balanced: {
    maxTimeGapMs: 4 * 60 * 60 * 1000, // 4h
    locationJumpMeters: 800,
    minGapBeforeLocationSplitMs: 35 * 60 * 1000,
    minClusterSize: 2,
  },
  loose: {
    maxTimeGapMs: 8 * 60 * 60 * 1000, // 8h
    locationJumpMeters: 3000,
    minGapBeforeLocationSplitMs: 60 * 60 * 1000,
    minClusterSize: 1,
  },
};

export const clusterPresets = CLUSTER_PRESETS;

export function clusterAssets(
  assets: EnrichedAsset[],
  preset: ClusterPreset,
  mode: ClusterMode = 'hybrid'
): PhotoCluster[] {
  if (!assets.length) return [];

  if (mode === 'time') {
    return clusterByDay(assets);
  }

  const config = CLUSTER_PRESETS[preset];
  const useGeo = mode !== 'time';
  const useTime = mode !== 'geo';
  const filtered = mode === 'geo' ? assets.filter((a) => !!a.location) : assets;
  const sorted = [...filtered].sort((a, b) => a.creationTime - b.creationTime);

  const rawClusters: PhotoCluster[] = [];
  let current: EnrichedAsset[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const asset = sorted[i];
    if (!current.length) {
      current.push(asset);
      continue;
    }

    const prev = current[current.length - 1];
    const timeGap = useTime ? asset.creationTime - prev.creationTime : 0;
    const locDistance = useGeo ? distanceMeters(prev.location, asset.location) : null;

    const largeTimeGap = useTime ? timeGap > config.maxTimeGapMs : false;
    const largeLocationJump =
      useGeo &&
      locDistance !== null &&
      locDistance > config.locationJumpMeters &&
      (timeGap > config.minGapBeforeLocationSplitMs || locDistance > config.locationJumpMeters * 1.6);
    const extremeLocationJump =
      useGeo && locDistance !== null && locDistance > config.locationJumpMeters * 2.5;

    const missingGeoBreak = mode === 'geo' && (!asset.location || !prev.location);

    if (largeTimeGap || largeLocationJump || extremeLocationJump || missingGeoBreak) {
      rawClusters.push(buildCluster(current));
      current = [asset];
    } else {
      current.push(asset);
    }
  }

  if (current.length) {
    rawClusters.push(buildCluster(current));
  }

  const merged = mergeSmallClusters(rawClusters, config);
  const enriched = merged.map(applyGeoStats);

  return enriched
    .sort((a, b) => b.start - a.start)
    .map((cluster) => ({
      ...cluster,
      assets: cluster.assets.sort((a, b) => b.creationTime - a.creationTime),
    }));
}

export function formatClusterTitle(
  cluster: PhotoCluster,
  locale?: string,
  showLocation: boolean = true
): string {
  const sameDay = isSameDay(cluster.start, cluster.end);
  const dateFormatter = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' });
  const startDate = dateFormatter.format(cluster.start);
  const endDate = dateFormatter.format(cluster.end);
  const datePart = sameDay ? startDate : `${startDate} - ${endDate}`;
  const locationPart = showLocation && cluster.center ? ` | ${formatLocation(cluster.center)}` : '';
  return `${datePart}${locationPart}`;
}

export function formatClusterSubtitle(
  cluster: PhotoCluster,
  locale?: string,
  showLocation: boolean = true
): string {
  const timeFormatter = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
  const start = timeFormatter.format(cluster.start);
  const end = timeFormatter.format(cluster.end);
  const range = start === end ? start : `${start} - ${end}`;
  const radius =
    showLocation && cluster.radiusMeters > 0 ? ` | ~${Math.round(cluster.radiusMeters)}m spread` : '';
  return `${cluster.assets.length} photo${cluster.assets.length === 1 ? '' : 's'} | ${range}${radius}`;
}

export function formatLocation(location: AssetLocation): string {
  const lat = location.latitude.toFixed(3);
  const lon = location.longitude.toFixed(3);
  return `${lat} deg, ${lon} deg`;
}

function mergeSmallClusters(clusters: PhotoCluster[], config: ClusterConfig): PhotoCluster[] {
  if (clusters.length <= 1) return clusters;

  const merged: PhotoCluster[] = [];

  clusters.forEach((cluster) => {
    const isSmall = cluster.assets.length < config.minClusterSize;
    if (isSmall && merged.length) {
      const prev = merged[merged.length - 1];
      const timeGap = cluster.start - prev.end;
      const distance = distanceMeters(centerOf(prev), centerOf(cluster));
      const canMerge =
        timeGap < config.maxTimeGapMs * 1.5 &&
        (distance === null || distance < config.locationJumpMeters * 1.5);

      if (canMerge) {
        merged[merged.length - 1] = buildCluster([...prev.assets, ...cluster.assets]);
        return;
      }
    }

    merged.push(cluster);
  });

  return merged;
}

function clusterByDay(assets: EnrichedAsset[]): PhotoCluster[] {
  const sorted = [...assets].sort((a, b) => a.creationTime - b.creationTime);
  const clusters: PhotoCluster[] = [];
  let current: EnrichedAsset[] = [];
  let currentKey: string | null = null;

  for (const asset of sorted) {
    const key = dayKey(asset.creationTime);
    if (!current.length || key === currentKey) {
      current.push(asset);
      currentKey = key;
      continue;
    }
    clusters.push(buildCluster(current));
    current = [asset];
    currentKey = key;
  }

  if (current.length) {
    clusters.push(buildCluster(current));
  }

  const enriched = clusters.map(applyGeoStats);
  return enriched
    .sort((a, b) => b.start - a.start)
    .map((cluster) => ({
      ...cluster,
      assets: cluster.assets.sort((a, b) => b.creationTime - a.creationTime),
    }));
}

function buildCluster(assets: EnrichedAsset[]): PhotoCluster {
  const start = assets[0]?.creationTime ?? Date.now();
  const end = assets[assets.length - 1]?.creationTime ?? start;
  const id = `cluster-${start}-${end}-${assets.length}`;

  return {
    id,
    assets,
    start,
    end,
    radiusMeters: 0,
  };
}

function applyGeoStats(cluster: PhotoCluster): PhotoCluster {
  const center = centerOf(cluster);
  const radius = center
    ? cluster.assets.reduce((max, asset) => {
        const distance = distanceMeters(asset.location, center) ?? 0;
        return Math.max(max, distance);
      }, 0)
    : 0;

  return {
    ...cluster,
    center: center ?? undefined,
    radiusMeters: radius,
  };
}

function centerOf(cluster: PhotoCluster): AssetLocation | null;
function centerOf(assets: EnrichedAsset[]): AssetLocation | null;
function centerOf(input: PhotoCluster | EnrichedAsset[]): AssetLocation | null {
  const assets = Array.isArray(input) ? input : input.assets;
  const located = assets.filter((asset) => asset.location) as (EnrichedAsset & {
    location: AssetLocation;
  })[];

  if (!located.length) return null;

  const sum = located.reduce(
    (acc, asset) => {
      acc.lat += asset.location.latitude;
      acc.lon += asset.location.longitude;
      return acc;
    },
    { lat: 0, lon: 0 }
  );

  return {
    latitude: sum.lat / located.length,
    longitude: sum.lon / located.length,
  };
}

function distanceMeters(a?: AssetLocation | null, b?: AssetLocation | null): number | null {
  if (!a || !b) return null;

  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return 6371000 * c;
}

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

function isSameDay(startMs: number, endMs: number): boolean {
  const start = new Date(startMs);
  const end = new Date(endMs);

  return (
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate()
  );
}

function dayKey(ms: number): string {
  const date = new Date(ms);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}
