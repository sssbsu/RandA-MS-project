import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowRight,
  Bike,
  Bus,
  Car,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Footprints,
  Heart,
  MapPin,
  Moon,
  Navigation,
  Search,
  Sun,
} from 'lucide-react';
import { CongestionTable } from './components/CongestionTable';
import { PlaceImage } from './components/PlaceImage';
import { TrafficAnalytics } from './components/TrafficAnalytics';
import { TrafficMap } from './components/TrafficMap';
import { HERO_BANNER_IMAGE, KOREA_LOCATIONS, ORIGIN_PRESETS, PLACES } from './data/places';
import type {
  NearbyTrafficInfo,
  Place,
  PlaceFilterCategory,
  SectionSummary,
  TrafficOverviewResponse,
  TransportMode,
} from './types';
import {
  computeNearbyTraffic,
  estimateRouteTime,
  formatDistance,
  formatDuration,
  formatKoreanTime,
  getGradeTextClass,
  haversineKm,
} from './utils/traffic';

const FAVORITES_KEY = 'jinju_guide_favorites_v1';
const THEME_KEY = 'jinju_guide_theme_v1';

function loadFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [selectedPlaceId, setSelectedPlaceId] = useState<string>(PLACES[0].id);
  const [favorites, setFavorites] = useState<string[]>(loadFavorites);

  const [originInput, setOriginInput] = useState<string>('진주역');
  const [originCoord, setOriginCoord] = useState<{ lat: number; lng: number; name: string } | null>({
    lat: KOREA_LOCATIONS['진주역'].lat,
    lng: KOREA_LOCATIONS['진주역'].lng,
    name: '진주역',
  });
  const [searchingOrigin, setSearchingOrigin] = useState(false);
  const [transport, setTransport] = useState<TransportMode>('driving');

  const [traffic, setTraffic] = useState<TrafficOverviewResponse | null>(null);
  const [loadingTraffic, setLoadingTraffic] = useState(true);
  const [trafficError, setTrafficError] = useState<string | null>(null);

  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    label?: string;
    key: number;
  } | null>(null);

  const [placeCategory, setPlaceCategory] = useState<PlaceFilterCategory>('전체');
  const [placeSort, setPlaceSort] = useState<'default' | 'smooth'>('default');

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // ignore storage errors
    }
  }, [favorites]);

  const fetchTrafficOverview = useCallback(async () => {
    setLoadingTraffic(true);
    setTrafficError(null);
    try {
      const res = await fetch('/api/traffic/overview');
      if (!res.ok) throw new Error('API error');
      const data = (await res.json()) as TrafficOverviewResponse;
      setTraffic(data);
    } catch {
      setTrafficError('진주시 ITS 실시간 교통정보에 연결할 수 없습니다. 잠시 후 새로고침해주세요.');
    } finally {
      setLoadingTraffic(false);
    }
  }, []);

  useEffect(() => {
    fetchTrafficOverview();
    const interval = window.setInterval(fetchTrafficOverview, 3 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [fetchTrafficOverview]);

  const selectedPlaceIndex = useMemo(
    () => Math.max(0, PLACES.findIndex((p) => p.id === selectedPlaceId)),
    [selectedPlaceId]
  );
  const selectedPlace = PLACES[selectedPlaceIndex];

  const nearbyTrafficByPlace = useMemo(() => {
    const map: Record<string, NearbyTrafficInfo> = {};
    const sections = traffic?.sections ?? [];
    for (const place of PLACES) {
      map[place.id] = computeNearbyTraffic(place, sections);
    }
    return map;
  }, [traffic?.sections]);

  const selectedNearby = nearbyTrafficByPlace[selectedPlace.id] ?? null;

  const smootherAlternative = useMemo(() => {
    if (!selectedNearby || selectedNearby.status === '원활' || !traffic?.sections.length) {
      return null;
    }
    const candidates = PLACES.filter(
      (p) =>
        p.id !== selectedPlace.id &&
        nearbyTrafficByPlace[p.id]?.status === '원활' &&
        (nearbyTrafficByPlace[p.id]?.avgSpeed ?? 0) > selectedNearby.avgSpeed + 5
    )
      .map((p) => ({
        place: p,
        nearby: nearbyTrafficByPlace[p.id],
        distanceFromSelected: haversineKm(selectedPlace.lat, selectedPlace.lng, p.lat, p.lng),
      }))
      .sort((a, b) => a.distanceFromSelected - b.distanceFromSelected);

    return candidates[0] ?? null;
  }, [nearbyTrafficByPlace, selectedNearby, selectedPlace, traffic?.sections.length]);

  const routeMetrics = useMemo(() => {
    if (!originCoord) return null;
    const distanceKm = haversineKm(
      originCoord.lat,
      originCoord.lng,
      selectedPlace.lat,
      selectedPlace.lng
    );
    const time = estimateRouteTime(distanceKm, transport, selectedNearby);
    return { distanceKm, ...time };
  }, [originCoord, selectedPlace, transport, selectedNearby]);

  const handleToggleFavorite = (placeId: string) => {
    setFavorites((prev) =>
      prev.includes(placeId) ? prev.filter((id) => id !== placeId) : [...prev, placeId]
    );
  };

  const handleRouteSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const query = originInput.trim();
    if (!query) return;

    const exactKey = Object.keys(KOREA_LOCATIONS).find((key) => query === key);
    const partialKey = exactKey ?? Object.keys(KOREA_LOCATIONS).find((key) => query.includes(key));
    if (partialKey) {
      const coord = KOREA_LOCATIONS[partialKey];
      setOriginCoord({ lat: coord.lat, lng: coord.lng, name: query });
      return;
    }

    setSearchingOrigin(true);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`);
      if (res.ok) {
        const data = (await res.json()) as { lat: number; lng: number };
        setOriginCoord({ lat: data.lat, lng: data.lng, name: query });
      } else {
        setOriginCoord({ ...KOREA_LOCATIONS['진주'], name: query });
      }
    } catch {
      setOriginCoord({ ...KOREA_LOCATIONS['진주'], name: query });
    } finally {
      setSearchingOrigin(false);
    }
  };

  const handleSelectPlace = useCallback((placeId: string) => {
    setSelectedPlaceId(placeId);
  }, []);

  const handleSelectPlaceByName = useCallback((name: string) => {
    const found = PLACES.find((p) => p.name === name);
    if (found) {
      setSelectedPlaceId(found.id);
      document.getElementById('workspace')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleFocusSection = useCallback((section: SectionSummary) => {
    if (section.centerLat === null || section.centerLng === null) return;
    setFocusTarget({
      lat: section.centerLat,
      lng: section.centerLng,
      zoom: 15,
      label: section.sectionName,
      key: Date.now(),
    });
    document.getElementById('workspace')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleStepPlace = (delta: number) => {
    const nextIdx = (selectedPlaceIndex + delta + PLACES.length) % PLACES.length;
    setSelectedPlaceId(PLACES[nextIdx].id);
  };

  const filteredPlaces = useMemo(() => {
    const list = PLACES.filter((place) => {
      if (placeCategory === '전체') return true;
      if (placeCategory === '즐겨찾기') return favorites.includes(place.id);
      return place.filterGroup === placeCategory;
    });
    if (placeSort === 'smooth') {
      return [...list].sort(
        (a, b) =>
          (nearbyTrafficByPlace[b.id]?.avgSpeed ?? 0) -
          (nearbyTrafficByPlace[a.id]?.avgSpeed ?? 0)
      );
    }
    return list;
  }, [placeCategory, favorites, placeSort, nearbyTrafficByPlace]);

  const defaultAnalyticsSectionId = useMemo(() => {
    const firstNearby = selectedNearby?.sections.find((s) => Boolean(s.sectionId));
    if (firstNearby?.sectionId) return firstNearby.sectionId;
    const preferredMatch = selectedPlace.preferredSectionNames
      .map((nm) => traffic?.mainSections.find((m) => m.prcsgSctnNm === nm)?.prcsgSctnId)
      .find(Boolean);
    return preferredMatch ?? traffic?.mainSections[0]?.prcsgSctnId ?? null;
  }, [selectedNearby, selectedPlace, traffic?.mainSections]);

  // External map provider links (safe declarative anchors)
  const destinationQuery = `${selectedPlace.name}, 진주시`;
  const originQuery = originCoord?.name || '진주역';
  const naverUrl = `https://map.naver.com/p/search/${encodeURIComponent(destinationQuery)}`;
  const kakaoUrl = `https://map.kakao.com/link/to/${encodeURIComponent(selectedPlace.name)},${selectedPlace.lat},${selectedPlace.lng}`;
  const googleTravelMode =
    transport === 'cycling' ? 'bicycling' : transport;
  const googleUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(originQuery)}&destination=${encodeURIComponent(destinationQuery)}&travelmode=${googleTravelMode}`;

  const isFavorite = favorites.includes(selectedPlace.id);
  const summary = traffic?.summary;
  const lastUpdatedText = traffic?.dataTimestamp ? formatKoreanTime(traffic.dataTimestamp) : null;

  return (
    <div className="min-h-screen bg-[#f6f7f4] text-[#19211d] transition-colors duration-200 dark:bg-[#121814] dark:text-[#edf2ee]">
      {/* Header: strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#e5eae5] bg-white/95 backdrop-blur-md dark:border-[#243029] dark:bg-[#151d18]/95">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between gap-8 px-4 sm:px-6">
          <a
            href="#top"
            className="font-display whitespace-nowrap shrink-0 text-lg font-extrabold tracking-tight text-[#1f4d3a] dark:text-[#8fd2b3]"
          >
            진주 길라잡이
          </a>

          <nav
            className="hidden items-center gap-7 text-sm font-medium text-[#5c6861] md:flex dark:text-[#a6b3ab]"
            aria-label="주요 메뉴"
          >
            <a
              href="#workspace"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#19211d] dark:hover:text-white"
            >
              길찾기
            </a>
            <a
              href="#traffic"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#19211d] dark:hover:text-white"
            >
              실시간 교통
            </a>
            <a
              href="#analytics"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#19211d] dark:hover:text-white"
            >
              시간대 분석
            </a>
            <a
              href="#places"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#19211d] dark:hover:text-white"
            >
              관광지
            </a>
          </nav>

          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            aria-label={darkMode ? '라이트 모드로 전환' : '다크 모드로 전환'}
            className="cursor-pointer inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#dce2dd] bg-white text-[#415048] transition-colors hover:bg-[#f2f5f2] dark:border-[#303e36] dark:bg-[#1c2620] dark:text-[#d0dbd4] dark:hover:bg-[#25332b]"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-[#163326] text-white">
          <img
            src={HERO_BANNER_IMAGE}
            alt="진주성 공북문 전경"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#11261c]/92 via-[#153124]/78 to-[#163326]/38" />

          <div className="relative mx-auto max-w-[1180px] px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-14">
            <p className="text-xs font-semibold tracking-wider text-[#cfe1d7]">
              진주시 ITS 실시간 교통 · 관광 통합 가이드
            </p>
            <h1 className="mt-2.5 max-w-2xl text-balance text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              진주까지, 막힘없이 갈까요?
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
              진주시 지능형교통체계(ITS)의 실시간 도로 속도·체증 정보와 시간대별 통행량을 반영해
              대표 명소까지 쾌적한 경로와 방문 시간을 안내합니다.
            </p>

            {/* Live Compact Summary Strip (unboxed clean metadata) */}
            <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium text-white/90 sm:text-[13px]">
              {summary ? (
                <>
                  <span className="tabular-nums">
                    주요 {summary.totalSections}개 구간 평균 <strong className="font-bold">{summary.avgSpeed} km/h</strong>
                  </span>
                  <span aria-hidden="true" className="text-white/40">·</span>
                  <span className="tabular-nums">
                    원활 {summary.smoothCount} / 지체 {summary.slowCount} / 정체 {summary.congestedCount}
                  </span>
                  {traffic?.weather.sky && (
                    <>
                      <span aria-hidden="true" className="text-white/40">·</span>
                      <span>
                        진주 날씨 {traffic.weather.sky}
                        {traffic.weather.temperature ? ` ${traffic.weather.temperature}°C` : ''}
                      </span>
                    </>
                  )}
                  {lastUpdatedText && (
                    <>
                      <span aria-hidden="true" className="text-white/40">·</span>
                      <span className="tabular-nums text-white/75">{lastUpdatedText} 기준</span>
                    </>
                  )}
                </>
              ) : loadingTraffic ? (
                <span className="text-white/75">진주시 ITS 실시간 교통정보 불러오는 중...</span>
              ) : (
                <span className="text-amber-200">실시간 교통정보 연결 확인 중</span>
              )}
            </div>
          </div>
        </section>

        {/* Search & Route Planner Card */}
        <section className="relative z-10 mx-auto -mt-9 max-w-[1180px] px-4 sm:px-6">
          <form
            onSubmit={handleRouteSubmit}
            className="grid grid-cols-1 gap-3.5 rounded-xl border border-[#e3e7e3] bg-white p-4 shadow-[0_12px_36px_rgba(20,42,32,0.08)] md:grid-cols-2 lg:grid-cols-[1.05fr_1.05fr_1.5fr_120px] lg:items-end lg:p-5 dark:border-[#2c3932] dark:bg-[#19221d]"
          >
            <div>
              <label
                htmlFor="origin-input"
                className="mb-1.5 block text-[11px] font-semibold text-[#5e6a63] dark:text-[#98a69e]"
              >
                출발지
              </label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1f4d3a] dark:text-[#7bc4a3]" />
                <input
                  id="origin-input"
                  type="text"
                  list="jinju-origin-list"
                  value={originInput}
                  onChange={(e) => setOriginInput(e.target.value)}
                  placeholder="예: 진주역, 진주IC, 서울역"
                  autoComplete="off"
                  className="h-11 w-full rounded-lg border border-[#dce2dd] bg-white pl-9 pr-3 text-sm text-[#19211d] outline-none focus:border-[#2c6a51] dark:border-[#324038] dark:bg-[#212d26] dark:text-white"
                />
                <datalist id="jinju-origin-list">
                  {ORIGIN_PRESETS.map((preset) => (
                    <option key={preset} value={preset} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label
                htmlFor="destination-select"
                className="mb-1.5 block text-[11px] font-semibold text-[#5e6a63] dark:text-[#98a69e]"
              >
                도착지 (진주 관광지)
              </label>
              <div className="relative">
                <Navigation className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#1f4d3a] dark:text-[#7bc4a3]" />
                <select
                  id="destination-select"
                  value={selectedPlace.id}
                  onChange={(e) => handleSelectPlace(e.target.value)}
                  className="h-11 w-full rounded-lg border border-[#dce2dd] bg-white pl-9 pr-8 text-sm font-medium text-[#19211d] outline-none focus:border-[#2c6a51] dark:border-[#324038] dark:bg-[#212d26] dark:text-white"
                >
                  {PLACES.map((place) => {
                    const st = nearbyTrafficByPlace[place.id]?.status;
                    return (
                      <option key={place.id} value={place.id}>
                        {place.name} {st ? `(${st})` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-1.5 block text-[11px] font-semibold text-[#5e6a63] dark:text-[#98a69e]">
                이동수단
              </legend>
              <div className="grid h-11 grid-cols-4 overflow-hidden rounded-lg border border-[#dce2dd] dark:border-[#324038]">
                {(
                  [
                    { id: 'driving', label: '자동차', Icon: Car },
                    { id: 'transit', label: '대중교통', Icon: Bus },
                    { id: 'walking', label: '도보', Icon: Footprints },
                    { id: 'cycling', label: '자전거', Icon: Bike },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const active = transport === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTransport(id)}
                      className={`cursor-pointer flex flex-col items-center justify-center gap-0.5 border-r border-[#dce2dd] text-[10px] font-semibold transition-colors last:border-r-0 dark:border-[#324038] ${
                        active
                          ? 'bg-[#eaf3ee] text-[#1f4d3a] dark:bg-[#233b30] dark:text-[#8fd2b3]'
                          : 'bg-white text-[#5d6862] hover:bg-[#f6f8f6] dark:bg-[#212d26] dark:text-[#9aa7a0] dark:hover:bg-[#27362e]'
                      }`}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.8} />
                      <span className="whitespace-nowrap">{label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <button
              type="submit"
              disabled={searchingOrigin}
              className="cursor-pointer inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#1f4d3a] px-4 text-sm font-bold text-white transition-colors hover:bg-[#173b2c] disabled:opacity-70 dark:bg-[#2d6d52] dark:hover:bg-[#358060]"
            >
              <Search className="h-4 w-4" />
              {searchingOrigin ? '검색 중' : '길찾기'}
            </button>
          </form>

          {trafficError && (
            <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              {trafficError}
            </div>
          )}
        </section>

        {/* Main 2-Column Workspace: Selected Attraction + Live Traffic Map */}
        <section id="workspace" className="mx-auto max-w-[1180px] px-4 pt-8 sm:px-6">
          <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[380px_1fr]">
            {/* Left: Place Detail & Nearby Real-Time Traffic */}
            <aside className="flex flex-col overflow-hidden rounded-xl border border-[#e3e7e3] bg-white dark:border-[#2a362f] dark:bg-[#18211c]">
              <div className="relative h-56 shrink-0 overflow-hidden bg-[#e4e9e4] dark:bg-[#1f2923]">
                <PlaceImage
                  src={selectedPlace.image}
                  alt={selectedPlace.name}
                  accentTone={selectedPlace.accentTone}
                  loading="eager"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/55 to-transparent" />
                <div className="absolute bottom-3 right-3 text-[11px] font-semibold tabular-nums text-white/95">
                  {selectedPlaceIndex + 1} / {PLACES.length}
                </div>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#5e6a63] dark:text-[#96a49c]">
                      <span className="font-semibold text-[#2c6a51] dark:text-[#7bc4a3]">
                        {selectedPlace.category}
                      </span>
                      {selectedNearby && traffic?.sections.length ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className={`font-bold ${getGradeTextClass(selectedNearby.status)}`}>
                            주변 {selectedNearby.status}
                          </span>
                        </>
                      ) : null}
                    </div>
                    <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#19211d] dark:text-white">
                      {selectedPlace.name}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleFavorite(selectedPlace.id)}
                    aria-label={isFavorite ? '즐겨찾기 해제' : '즐겨찾기 추가'}
                    className={`cursor-pointer flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
                      isFavorite
                        ? 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-400'
                        : 'border-[#dce2dd] bg-white text-[#69756e] hover:text-rose-600 dark:border-[#324038] dark:bg-[#1e2822] dark:text-[#9ba8a1]'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <p className="mt-1.5 text-xs text-[#707c75] dark:text-[#919f97]">
                  {selectedPlace.address}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-[#434f49] dark:text-[#c5d0c9]">
                  {selectedPlace.description}
                </p>
                <a
                  href={selectedPlace.photoSource}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block text-[11px] text-[#7a867f] hover:text-[#1f4d3a] hover:underline dark:hover:text-[#7bc4a3]"
                >
                  사진 출처: {selectedPlace.photoCredit}
                </a>

                {/* Nearby Live Traffic Sections */}
                <div className="mt-5 border-t border-[#edf0ed] pt-4 dark:border-[#26332c]">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h3 className="text-xs font-bold text-[#19211d] dark:text-white">
                      주변 진입도로 실시간 소통
                    </h3>
                    {selectedNearby && selectedNearby.avgSpeed > 0 && (
                      <span className="text-xs font-semibold tabular-nums text-[#5b6760] dark:text-[#a2b0a8]">
                        평균 {selectedNearby.avgSpeed} km/h
                      </span>
                    )}
                  </div>

                  {selectedNearby && selectedNearby.sections.length > 0 ? (
                    <ul className="space-y-1.5">
                      {selectedNearby.sections.slice(0, 3).map((sec) => (
                        <li key={sec.sectionName}>
                          <button
                            type="button"
                            onClick={() => handleFocusSection(sec)}
                            className="cursor-pointer flex w-full items-center justify-between rounded-lg bg-[#f6f8f6] px-3 py-2 text-left transition-colors hover:bg-[#ebf1ec] dark:bg-[#1f2923] dark:hover:bg-[#26342c]"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="truncate text-xs font-semibold text-[#19211d] dark:text-[#eaf0ec]">
                                {sec.sectionName}
                              </div>
                              <div className="text-[11px] tabular-nums text-[#748079] dark:text-[#919f97]">
                                {sec.distanceKm.toFixed(1)} km 거리
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <div className={`text-xs font-bold ${getGradeTextClass(sec.gradeName)}`}>
                                {sec.gradeName}
                              </div>
                              <div className="text-[11px] tabular-nums text-[#59655f] dark:text-[#b2beb7]">
                                {sec.speed.toFixed(1)} km/h
                              </div>
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-[#707c75] dark:text-[#919f97]">
                      인근 구간 데이터를 불러오는 중입니다.
                    </p>
                  )}
                </div>

                {/* External Route Links */}
                <div className="mt-auto grid grid-cols-3 gap-2 pt-5">
                  <a
                    href={naverUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[#dce2dd] bg-white text-xs font-semibold text-[#0d7a3e] transition-colors hover:bg-[#f2f7f3] dark:border-[#324038] dark:bg-[#1f2923] dark:text-[#5ad48d]"
                  >
                    네이버지도
                    <ExternalLink className="h-3 w-3 opacity-70" />
                  </a>
                  <a
                    href={kakaoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[#dce2dd] bg-white text-xs font-semibold text-[#7a6100] transition-colors hover:bg-[#faf8ee] dark:border-[#324038] dark:bg-[#1f2923] dark:text-[#e9c84a]"
                  >
                    카카오맵
                    <ExternalLink className="h-3 w-3 opacity-70" />
                  </a>
                  <a
                    href={googleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[#dce2dd] bg-white text-xs font-semibold text-[#2d5ea8] transition-colors hover:bg-[#f2f6fb] dark:border-[#324038] dark:bg-[#1f2923] dark:text-[#7db0ff]"
                  >
                    구글지도
                    <ExternalLink className="h-3 w-3 opacity-70" />
                  </a>
                </div>
              </div>
            </aside>

            {/* Right: Route Summary + Live Interactive Traffic Map */}
            <div className="flex flex-col rounded-xl border border-[#e3e7e3] bg-white p-5 dark:border-[#2a362f] dark:bg-[#18211c]">
              {/* Route Header & ETA Summary */}
              <div className="mb-4 flex flex-col gap-3 border-b border-[#edf0ed] pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#26332c]">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-[#69756e] dark:text-[#96a49c]">
                    {originCoord?.name ?? '출발지 미선택'}
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#8c9791]" />
                  <strong className="font-bold text-[#19211d] dark:text-white">
                    {selectedPlace.name}
                  </strong>
                </div>

                {routeMetrics && (
                  <div className="flex items-center gap-5 tabular-nums">
                    <div>
                      <span className="block text-[10px] font-medium text-[#707c75] dark:text-[#96a49c]">
                        교통 반영 예상 시간
                      </span>
                      <span className="text-base font-bold text-[#19211d] dark:text-white">
                        {formatDuration(routeMetrics.adjustedMinutes)}
                        {routeMetrics.extraMinutes > 0 && (
                          <span className="ml-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                            (+{routeMetrics.extraMinutes}분)
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="border-l border-[#e6ebe6] pl-5 dark:border-[#2c3831]">
                      <span className="block text-[10px] font-medium text-[#707c75] dark:text-[#96a49c]">
                        직선 거리
                      </span>
                      <span className="text-base font-bold text-[#19211d] dark:text-white">
                        {formatDistance(routeMetrics.distanceKm)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Congestion Alternative Suggestion */}
              {smootherAlternative && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-900 dark:bg-amber-950/35 dark:text-amber-200">
                  <span>
                    현재 <strong>{selectedPlace.name}</strong> 주변 도로가{' '}
                    <strong>{selectedNearby?.status}</strong>입니다. 인근{' '}
                    <strong>{smootherAlternative.place.name}</strong> 방면은 평균{' '}
                    <strong className="tabular-nums">{smootherAlternative.nearby.avgSpeed} km/h</strong>로 원활합니다.
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelectPlace(smootherAlternative.place.id)}
                    className="cursor-pointer whitespace-nowrap font-bold underline underline-offset-2 hover:opacity-80"
                  >
                    {smootherAlternative.place.name} 보기
                  </button>
                </div>
              )}

              {/* Live Leaflet Traffic Map */}
              <TrafficMap
                places={PLACES}
                selectedPlace={selectedPlace}
                onSelectPlace={handleSelectPlace}
                roadLinks={traffic?.roadLinks ?? []}
                congestedAreas={traffic?.congestedAreas ?? []}
                nearbyTrafficByPlace={nearbyTrafficByPlace}
                focusTarget={focusTarget}
                darkMode={darkMode}
                loading={loadingTraffic}
                onRefresh={fetchTrafficOverview}
                dataTimestamp={traffic?.dataTimestamp ?? null}
                originCoordinate={originCoord}
              />

              <p className="mt-3 text-[11px] leading-relaxed text-[#7a867f] dark:text-[#8f9d95]">
                * 지도 도로색은 진주시 ITS 실시간 링크 속도 기준({summary ? `${summary.totalLinks.toLocaleString()}개 도로 링크` : '연결 중'})입니다.
                예상 시간은 직선 거리와 주변 도로 속도를 반영한 참고값입니다.
              </p>
            </div>
          </div>
        </section>

        {/* Real-Time Road Congestion Table & Incidents */}
        <CongestionTable
          sections={traffic?.sections ?? []}
          incidents={traffic?.incidents ?? []}
          places={PLACES}
          loading={loadingTraffic}
          onFocusSection={handleFocusSection}
          onSelectPlaceByName={handleSelectPlaceByName}
        />

        {/* Hourly Traffic Statistics (from /its/stt/view) */}
        <TrafficAnalytics
          selectedPlace={selectedPlace}
          defaultSectionId={defaultAnalyticsSectionId}
          mainSections={traffic?.mainSections ?? []}
          areas={traffic?.areas ?? []}
          filterDate={traffic?.filterDate ?? { startDay: '2026-12-01', endDay: '2026-12-23' }}
          recentHourlyIO={traffic?.hourlyIO ?? []}
          darkMode={darkMode}
        />

        {/* Jinju Attractions Grid */}
        <section id="places" className="mx-auto max-w-[1180px] px-4 py-12 sm:px-6">
          <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#2c6a51] dark:text-[#7bc4a3]">
                진주 관광지 모음
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#19211d] dark:text-white">
                도로 상황과 함께 고르는 진주 명소
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPlaceSort((prev) => (prev === 'default' ? 'smooth' : 'default'))}
                className="cursor-pointer whitespace-nowrap rounded-lg border border-[#dce2dd] bg-white px-3 py-1.5 text-xs font-medium text-[#3e4a44] hover:bg-[#f4f6f3] dark:border-[#324038] dark:bg-[#1a241e] dark:text-[#c7d2cb]"
              >
                {placeSort === 'smooth' ? '정렬: 도로 쾌적순' : '정렬: 기본 추천순'}
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleStepPlace(-1)}
                  aria-label="이전 명소"
                  className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-lg border border-[#dce2dd] bg-white text-[#415048] hover:bg-[#f2f5f2] dark:border-[#324038] dark:bg-[#1a241e] dark:text-[#c7d2cb]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStepPlace(1)}
                  aria-label="다음 명소"
                  className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-lg border border-[#dce2dd] bg-white text-[#415048] hover:bg-[#f2f5f2] dark:border-[#324038] dark:bg-[#1a241e] dark:text-[#c7d2cb]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <div
            className="mb-5 inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#edf0ec] p-1 dark:bg-[#1f2923]"
            role="tablist"
            aria-label="관광지 카테고리 필터"
          >
            {(['전체', '역사 · 문화', '자연 · 산책', '야경 · 축제', '즐겨찾기'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={placeCategory === cat}
                  onClick={() => setPlaceCategory(cat)}
                  className={`cursor-pointer whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    placeCategory === cat
                      ? 'bg-white text-[#19211d] shadow-xs dark:bg-[#121814] dark:text-white'
                      : 'text-[#5b6660] hover:text-[#19211d] dark:text-[#9eaaa3] dark:hover:text-white'
                  }`}
                >
                  {cat === '즐겨찾기' ? `즐겨찾기 ${favorites.length}` : cat}
                </button>
              )
            )}
          </div>

          {filteredPlaces.length === 0 ? (
            <div className="rounded-xl border border-[#e3e7e3] bg-white p-10 text-center text-sm text-[#6b7770] dark:border-[#2a362f] dark:bg-[#18211c] dark:text-[#98a69e]">
              선택한 조건에 해당하는 관광지가 없습니다.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {filteredPlaces.map((place: Place) => {
                const isSelected = place.id === selectedPlace.id;
                const nearby = nearbyTrafficByPlace[place.id];
                return (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => {
                      handleSelectPlace(place.id);
                      document
                        .getElementById('workspace')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className={`cursor-pointer group relative h-48 overflow-hidden rounded-xl text-left transition-transform duration-200 hover:-translate-y-0.5 ${
                      isSelected ? 'ring-2 ring-[#1f4d3a] ring-offset-2 ring-offset-[#f6f7f4] dark:ring-[#7bc4a3] dark:ring-offset-[#121814]' : ''
                    }`}
                  >
                    <PlaceImage
                      src={place.image}
                      alt={place.name}
                      accentTone={place.accentTone}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                    <div className="absolute inset-x-3.5 bottom-3 text-white">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-white/85">
                        <span>{place.category}</span>
                        {nearby && nearby.avgSpeed > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums font-semibold">
                              {nearby.status} {nearby.avgSpeed}km/h
                            </span>
                          </>
                        )}
                      </div>
                      <strong className="mt-0.5 block text-base font-bold tracking-tight">
                        {place.name}
                      </strong>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Travel Tips Band */}
        <section className="border-t border-[#e5eae5] bg-[#edf1ec] py-12 dark:border-[#243029] dark:bg-[#161f1a]">
          <div className="mx-auto grid max-w-[1180px] grid-cols-1 gap-8 px-4 sm:px-6 lg:grid-cols-[260px_1fr]">
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#2c6a51] dark:text-[#7bc4a3]">
                여행 팁
              </p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-[#19211d] dark:text-white">
                더 여유롭게 떠나는 진주 여행
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <article className="rounded-xl border border-[#dde4dd] bg-white/80 p-4 dark:border-[#2a3830] dark:bg-[#1d2721]">
                <h3 className="text-sm font-bold text-[#19211d] dark:text-white">혼잡 시간대 회피</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5c6861] dark:text-[#a2b0a8]">
                  출퇴근 시간대에는 공단로타리·구진주역사거리 일대가 지체되기 쉬워 시간대 분석에서 한산한 시간을 확인하세요.
                </p>
              </article>
              <article className="rounded-xl border border-[#dde4dd] bg-white/80 p-4 dark:border-[#2a3830] dark:bg-[#1d2721]">
                <h3 className="text-sm font-bold text-[#19211d] dark:text-white">철도 · 광역 접근</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5c6861] dark:text-[#a2b0a8]">
                  서울·부산에서 진주역으로 이동한 뒤 대중교통이나 도심 외곽 명소(월아산·금호지) 연계 코스를 추천합니다.
                </p>
              </article>
              <article className="rounded-xl border border-[#dde4dd] bg-white/80 p-4 dark:border-[#2a3830] dark:bg-[#1d2721]">
                <h3 className="text-sm font-bold text-[#19211d] dark:text-white">남강 도보 코스</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5c6861] dark:text-[#a2b0a8]">
                  진주성 → 촉석루 → 국립진주박물관 → 진주 음악분수대는 가까이 모여 있어 주차 후 도보 이동이 편리합니다.
                </p>
              </article>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#163326] py-8 text-white">
        <div className="mx-auto flex max-w-[1180px] flex-col items-start justify-between gap-3 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <span className="font-display text-sm font-bold tracking-wider">진주 길라잡이</span>
            <p className="mt-1 text-xs text-white/65">
              교통 데이터 출처: 진주시 지능형교통체계(its.jinju.go.kr)
            </p>
          </div>
          {traffic?.cityInfo.population && traffic?.cityInfo.vehicles && (
            <p className="text-xs tabular-nums text-white/65">
              진주시 인구 {traffic.cityInfo.population.toLocaleString()}명 · 등록 차량{' '}
              {traffic.cityInfo.vehicles.toLocaleString()}대
            </p>
          )}
        </div>
      </footer>
    </div>
  );
}
