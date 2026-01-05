import { createContext, type ReactNode, useContext, useMemo, useState } from 'react';

type Lang = 'en' | 'ru';

type I18nContextValue = {
  lang: Lang;
  locale: string;
  setLang: (lang: Lang) => void;
  t: (key: keyof typeof STRINGS['en']) => string;
};

const STRINGS = {
  en: {
    photoClustersTitle: 'Photo clusters',
    photoClustersSubtitle: 'Grouped by day or location',
    about: 'About',
    presetEvents: 'Events',
    presetEventsNote: 'Short sessions, narrow areas',
    presetBalanced: 'Balanced',
    presetBalancedNote: 'Default',
    presetTrips: 'Trips',
    presetTripsNote: 'Merge nearby sessions',
    refresh: 'Refresh',
    updated: 'Updated',
    noPhotos: 'No photos found in the media library.',
    building: 'Building clusters...',
    allowAccessTitle: 'Allow access',
    allowAccessBody: 'Allow access to the media library so we can group your photos by day or place (GPS from EXIF).',
    allowAccessButton: 'Grant access',
    errorLoad: 'Failed to load media assets',
    debugTitle: 'Debug',
    debugAssets: 'assets',
    debugWithLocation: 'with location',
    debugEvents: 'events',
    clusterNotFound: 'Cluster not found.',
    noGps: 'No GPS data',
    center: 'Center',
    duration: 'Duration',
    allPhotos: 'All photos',
    misc: 'Misc',
    language: 'Language',
    howWorks: 'How clustering works',
    desc1:
      'There are two modes: Time groups photos strictly by calendar day. Geo groups photos by location jumps based on GPS metadata and ignores time gaps.',
    presetsTitle: 'Preset',
    presetsBody:
      'Clustering is fixed to Balanced with a medium location split threshold. Time mode always groups by day; Geo mode groups by location only.',
    tipsTitle: 'Tips',
    tip1: 'Keep location metadata enabled in the camera.',
    tip2: 'Refresh after granting access or adding photos.',
    tip3: 'Geo shows only photos with GPS; Time shows all photos by day.',
    modeTime: 'Time (by day)',
    modeGeo: 'Geo (by location)',
  },
  ru: {
    photoClustersTitle: 'Кластеры фото',
    photoClustersSubtitle: 'Группировка по дням или по гео',
    about: 'О приложении',
    presetEvents: 'События',
    presetEventsNote: 'Короткие сессии, небольшой радиус',
    presetBalanced: 'Баланс',
    presetBalancedNote: 'По умолчанию',
    presetTrips: 'Поездки',
    presetTripsNote: 'Объединять близкие сессии',
    refresh: 'Обновить',
    updated: 'Обновлено',
    noPhotos: 'В медиатеке нет фото.',
    building: 'Собираем кластеры...',
    allowAccessTitle: 'Дайте доступ',
    allowAccessBody:
      'Разрешите доступ к медиатеке, чтобы группировать фото по дням или месту (GPS из EXIF).',
    allowAccessButton: 'Разрешить',
    errorLoad: 'Не удалось загрузить фото',
    debugTitle: 'Отладка',
    debugAssets: 'фото',
    debugWithLocation: 'с гео',
    debugEvents: 'событий',
    clusterNotFound: 'Кластер не найден.',
    noGps: 'Нет GPS-данных',
    center: 'Центр',
    duration: 'Длительность',
    allPhotos: 'Все фото',
    misc: 'Разное',
    language: 'Язык',
    howWorks: 'Как работает',
    desc1:
      'Есть два режима: Время группирует фото строго по календарным дням. Гео группирует по скачкам локации на основе GPS-метаданных и не учитывает время.',
    presetsTitle: 'Пресет',
    presetsBody:
      'Сейчас используется фиксированный пресет Balanced со средним порогом разделения по локации. В режиме времени всегда группируем по дням, в гео - только по локации.',
    tipsTitle: 'Советы',
    tip1: 'Включите геометки в камере.',
    tip2: 'После доступа или новых фото нажмите Обновить.',
    tip3: 'Гео показывает только фото с GPS; Время - все фото по дням.',
    modeTime: 'По дням',
    modeGeo: 'По гео',
  },
};

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>('en');
  const locale = lang === 'ru' ? 'ru-RU' : 'en-US';

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      locale,
      setLang,
      t: (key) => STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key,
    }),
    [lang, locale]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
