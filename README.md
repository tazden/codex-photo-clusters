# Photo Clusters (Expo Go compatible)

Expo SDK 54 + Expo Router app that groups device photos into clusters. Works in Expo Go (no native builds) and does not require any external servers.

## How to run
- `npm install`
- `npm run start` (Expo dev server), open in Expo Go / iOS Simulator / Android Emulator.
- Allow photo access; GPS metadata helps Geo mode.

## Modes
- **Time**: groups photos strictly by calendar day (all photos).
- **Geo**: groups photos by location jumps using GPS EXIF; only photos with location are included.

## Clustering logic
- Load up to ~500 latest photos with `creationTime` and EXIF location (if present).
- Geo mode splits by location jumps (Haversine) with the Balanced threshold.
- Each cluster gets center/radius and is sorted by recency.

## Limitations
- Geo mode ignores photos without GPS.
- No AI or semantic vision analysis; clustering is heuristic only.
- Android 13+ in Expo Go gives limited media access; for full access use a development build.
