import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';

import { clusterAssets } from '@/lib/clustering';
import type { ClusterMode, ClusterPreset, EnrichedAsset, PhotoCluster } from '@/lib/clustering';

type ClustersContextValue = {
  assets: EnrichedAsset[];
  clusters: PhotoCluster[];
  preset: ClusterPreset;
  mode: ClusterMode;
  lastRefreshed?: number;
  debugInfo: DebugInfo;
  setAssets: (assets: EnrichedAsset[]) => void;
  setPreset: (preset: ClusterPreset) => void;
  setMode: (mode: ClusterMode) => void;
  setLastRefreshed: (value?: number) => void;
};

const ClustersContext = createContext<ClustersContextValue | undefined>(undefined);

export function ClustersProvider({ children }: { children: ReactNode }) {
  const [assets, setAssets] = useState<EnrichedAsset[]>([]);
  const [preset, setPreset] = useState<ClusterPreset>('balanced');
  const [mode, setMode] = useState<ClusterMode>('geo');
  const [lastRefreshed, setLastRefreshed] = useState<number | undefined>(undefined);

  const clusters = useMemo(() => clusterAssets(assets, preset, mode), [assets, preset, mode]);

  const assetsWithLocation = useMemo(
    () => assets.filter((asset) => !!asset.location).length,
    [assets]
  );

  const debugInfo: DebugInfo = {
    totalAssets: assets.length,
    assetsWithLocation,
    eventsCount: clusters.length,
  };

  const value = useMemo(
    () => ({
      assets,
      clusters,
      preset,
      mode,
      lastRefreshed,
      debugInfo,
      setAssets,
      setPreset,
      setMode,
      setLastRefreshed,
    }),
    [assets, clusters, lastRefreshed, preset, mode, debugInfo]
  );

  return <ClustersContext.Provider value={value}>{children}</ClustersContext.Provider>;
}

export function useClusters() {
  const context = useContext(ClustersContext);
  if (!context) {
    throw new Error('useClusters must be used within ClustersProvider');
  }
  return context;
}

type DebugInfo = {
  totalAssets: number;
  assetsWithLocation: number;
  eventsCount: number;
};
