import { File } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';

import type { AssetLocation, EnrichedAsset } from './clustering';

const PAGE_SIZE = 200;
const DEFAULT_LIMIT = 500;
const INFO_BATCH_SIZE = 25;

export async function loadLibraryAssets(limit: number = DEFAULT_LIMIT): Promise<EnrichedAsset[]> {
  const collected: MediaLibrary.Asset[] = [];
  let page = await MediaLibrary.getAssetsAsync({
    first: Math.min(PAGE_SIZE, limit),
    sortBy: ['creationTime'],
    mediaType: ['photo'],
  });

  collected.push(...page.assets);

  while (page.hasNextPage && collected.length < limit) {
    page = await MediaLibrary.getAssetsAsync({
      first: Math.min(PAGE_SIZE, limit - collected.length),
      after: page.endCursor,
      sortBy: ['creationTime'],
      mediaType: ['photo'],
    });
    collected.push(...page.assets);
  }

  const truncated = collected.slice(0, limit);
  const withInfo: EnrichedAsset[] = [];

  for (let i = 0; i < truncated.length; i += INFO_BATCH_SIZE) {
    const slice = truncated.slice(i, i + INFO_BATCH_SIZE);
    const details = await Promise.all(
      slice.map((asset) =>
        MediaLibrary.getAssetInfoAsync(asset, { shouldDownloadFromNetwork: true }).catch(() => null)
      )
    );

    details.forEach((info, idx) => {
      if (!info) return;
      const base = slice[idx];
      const mapped = mapAsset(base, info);
      if (mapped) {
        withInfo.push(mapped);
      }
    });
  }

  const existing: EnrichedAsset[] = [];
  for (const asset of withInfo) {
    const uri = (asset as MediaLibrary.AssetInfo).localUri ?? asset.uri;
    if (!uri) continue;
    if ((asset as any).isNetworkAsset === true && !(asset as any).localUri) {
      continue;
    }
    try {
      if (uri.startsWith('file://')) {
        // Only run existence check for real file paths; content:// and ph:// are handled by the image loader.
        const file = new File(uri);
        const meta = file.info();
        if (!meta.exists || (meta.size ?? 0) <= 0) {
          continue;
        }
      }
      existing.push({
        ...asset,
        uri,
        localUri: (asset as MediaLibrary.AssetInfo).localUri ?? null,
        originalUri: (asset as any).originalUri ?? asset.uri ?? null,
      });
    } catch {
      // ignore missing files
    }
  }

  return existing;
}

function mapAsset(
  asset: MediaLibrary.Asset,
  info: MediaLibrary.AssetInfo & { location?: AssetLocation | null }
): EnrichedAsset | null {
  // Skip cloud-only assets without a local file to avoid blank tiles.
  if ((info as any).isNetworkAsset === true && !info.localUri) {
    return null;
  }
  const creationTime = info.creationTime ?? asset.creationTime ?? Date.now();
  const modificationTime = info.modificationTime ?? asset.modificationTime ?? creationTime;
  const location = info.location ?? exifToLocation(info.exif);
  const uri = info.localUri ?? asset.localUri ?? asset.uri ?? info.uri;
  const originalUri = asset.uri ?? info.uri ?? null;
  if (!uri) return null;
  const width = info.width ?? asset.width ?? 0;
  const height = info.height ?? asset.height ?? 0;
  if (!width || !height) return null;

  return {
    ...asset,
    ...info,
    uri,
    localUri: info.localUri ?? asset.localUri ?? null,
    originalUri,
    creationTime,
    modificationTime,
    location,
  };
}

function exifToLocation(exif: MediaLibrary.Asset['exif']): AssetLocation | undefined {
  if (!exif) return undefined;

  const rawLat =
    (exif as any)?.GPSLatitude ?? (exif as any)?.gpsLatitude ?? (exif as any)?.latitude ?? null;
  const rawLon =
    (exif as any)?.GPSLongitude ?? (exif as any)?.gpsLongitude ?? (exif as any)?.longitude ?? null;

  const lat = coerceNumber(rawLat);
  const lon = coerceNumber(rawLon);

  if (typeof lat === 'number' && typeof lon === 'number') {
    return { latitude: lat, longitude: lon };
  }

  return undefined;
}

function coerceNumber(value: unknown): number | null {
  if (typeof value === 'number' && isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}
