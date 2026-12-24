import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, RefreshCw } from 'lucide-react';
import type {
  CongestedArea,
  NearbyTrafficInfo,
  Place,
  RoadLinkCompact,
  TrafficGrade,
} from '../types';
import { escapeHtml, getGradeColor } from '../utils/traffic';

type MapLayerFilter = 'all' | 'congested' | 'places';

interface TrafficMapProps {
  places: Place[];
  selectedPlace: Place;
  onSelectPlace: (placeId: string) => void;
  roadLinks: RoadLinkCompact[];
  congestedAreas: CongestedArea[];
  nearbyTrafficByPlace: Record<string, NearbyTrafficInfo>;
  focusTarget: { lat: number; lng: number; zoom: number; label?: string; key: number } | null;
  darkMode: boolean;
  loading: boolean;
  onRefresh: () => void;
  dataTimestamp: number | null;
  originCoordinate: { lat: number; lng: number; name: string } | null;
}

export function TrafficMap({
  places,
  selectedPlace,
  onSelectPlace,
  roadLinks,
  congestedAreas,
  nearbyTrafficByPlace,
  focusTarget,
  darkMode,
  loading,
  onRefresh,
  dataTimestamp,
  originCoordinate,
}: TrafficMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const roadsLayerRef = useRef<L.LayerGroup | null>(null);
  const hotspotsLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLineRef = useRef<L.LayerGroup | null>(null);
  const didMountPanRef = useRef(false);

  const [layerFilter, setLayerFilter] = useState<MapLayerFilter>('all');
  const [showHotspots, setShowHotspots] = useState(true);

  const tileUrl = useMemo(() => {
    return darkMode
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
  }, [darkMode]);

  const safeFlyTo = (lat: number, lng: number, zoom: number, duration = 0.45) => {
    const map = mapRef.current;
    if (!map || !Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(zoom)) {
      return;
    }
    const size = map.getSize();
    if (!size || size.x <= 0 || size.y <= 0) {
      map.invalidateSize();
      map.setView([lat, lng], zoom, { animate: false });
      return;
    }
    const current = map.getCenter();
    const sameSpot =
      Math.abs(current.lat - lat) < 0.0001 &&
      Math.abs(current.lng - lng) < 0.0001 &&
      Math.abs(map.getZoom() - zoom) < 0.01;
    if (sameSpot) {
      return;
    }
    try {
      map.stop();
      map.flyTo([lat, lng], zoom, { duration });
    } catch {
      map.setView([lat, lng], zoom, { animate: false });
    }
  };

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialLat = Number.isFinite(selectedPlace.lat) ? selectedPlace.lat : 35.189;
    const initialLng = Number.isFinite(selectedPlace.lng) ? selectedPlace.lng : 128.078;

    const map = L.map(el, {
      center: [initialLat, initialLng],
      zoom: 13,
      zoomControl: true,
      attributionControl: true,
    });

    tileLayerRef.current = L.tileLayer(tileUrl, {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      maxZoom: 19,
    }).addTo(map);

    roadsLayerRef.current = L.layerGroup().addTo(map);
    hotspotsLayerRef.current = L.layerGroup().addTo(map);
    routeLineRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);

    mapRef.current = map;

    const rafId = window.requestAnimationFrame(() => {
      map.invalidateSize();
    });

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        map.invalidateSize();
      });
      observer.observe(el);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      map.stop();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch basemap tiles when darkMode changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    tileLayerRef.current = L.tileLayer(tileUrl, {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      maxZoom: 19,
    }).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [tileUrl]);

  // Render live Jinju ITS road traffic polylines
  useEffect(() => {
    const group = roadsLayerRef.current;
    if (!group) return;
    group.clearLayers();

    if (layerFilter === 'places' || !roadLinks.length) return;

    // Draw smooth roads first so congested roads stand out cleanly on top
    const ordered = [...roadLinks].sort((a, b) => Number(a.grade) - Number(b.grade));

    for (const link of ordered) {
      if (layerFilter === 'congested' && link.grade === '1') continue;
      if (link.coords.length < 2) continue;
      const validCoords = link.coords.filter(
        ([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng)
      );
      if (validCoords.length < 2) continue;

      const color = getGradeColor(link.grade);
      const isSlowOrCongested = link.grade !== '1';
      const weight = link.grade === '3' ? 5 : link.grade === '2' ? 4 : 2.5;
      const opacity = isSlowOrCongested ? 0.92 : darkMode ? 0.55 : 0.62;

      const polyline = L.polyline(validCoords, {
        color,
        weight,
        opacity,
        lineCap: 'round',
        lineJoin: 'round',
      });

      const limitText = link.limitSpeed ? ` / 제한 ${link.limitSpeed} km/h` : '';
      const popupHtml = `
        <div style="min-width:170px;">
          <div style="font-size:11px;font-weight:700;color:${color};margin-bottom:2px;">
            ${escapeHtml(link.gradeName)} · ${link.speed.toFixed(1)} km/h
          </div>
          <div style="font-size:13px;font-weight:700;margin-bottom:4px;">
            ${escapeHtml(link.sectionName)}
          </div>
          <div style="font-size:11px;opacity:0.75;">
            도로: ${escapeHtml(link.roadName)}${escapeHtml(limitText)}
          </div>
          <div style="font-size:11px;opacity:0.75;margin-top:2px;">
            통행량 ${link.volume.toLocaleString()} · 점유율 ${link.occupancy.toFixed(1)}%
          </div>
        </div>
      `;
      polyline.bindPopup(popupHtml);
      polyline.addTo(group);
    }
  }, [roadLinks, layerFilter, darkMode]);

  // Render congested intersection hotspots
  useEffect(() => {
    const group = hotspotsLayerRef.current;
    if (!group) return;
    group.clearLayers();

    if (!showHotspots || layerFilter === 'places' || !congestedAreas.length) return;

    for (const area of congestedAreas.slice(0, 35)) {
      if (!Number.isFinite(area.lat) || !Number.isFinite(area.lng)) continue;
      const radius = Math.min(18, Math.max(6, 5 + area.cnt * 1.4));
      const color = area.cnt >= 5 ? '#dc2626' : '#d97706';
      const circle = L.circleMarker([area.lat, area.lng], {
        radius,
        color,
        weight: 1.5,
        fillColor: color,
        fillOpacity: 0.24,
      });
      circle.bindPopup(
        `<div style="min-width:140px;">
          <div style="font-size:11px;font-weight:700;color:${color};">상습 혼잡 지점</div>
          <div style="font-size:12px;margin-top:3px;">지체/정체 감지 <strong>${area.cnt}회</strong></div>
          <div style="font-size:11px;opacity:0.75;">혼잡 비율 ${(area.ratio * 100).toFixed(1)}%</div>
        </div>`
      );
      circle.addTo(group);
    }
  }, [congestedAreas, showHotspots, layerFilter]);

  // Render origin-to-destination reference arc (for nearby Jinju origins)
  useEffect(() => {
    const group = routeLineRef.current;
    if (!group) return;
    group.clearLayers();
    if (!originCoordinate) return;
    if (
      !Number.isFinite(originCoordinate.lat) ||
      !Number.isFinite(originCoordinate.lng) ||
      !Number.isFinite(selectedPlace.lat) ||
      !Number.isFinite(selectedPlace.lng)
    ) {
      return;
    }

    const line = L.polyline(
      [
        [originCoordinate.lat, originCoordinate.lng],
        [selectedPlace.lat, selectedPlace.lng],
      ],
      {
        color: darkMode ? '#93c5fd' : '#1f4d3a',
        weight: 2.5,
        dashArray: '6, 8',
        opacity: 0.78,
      }
    );
    line.addTo(group);

    const originMarker = L.circleMarker([originCoordinate.lat, originCoordinate.lng], {
      radius: 6,
      color: '#1f4d3a',
      weight: 2,
      fillColor: '#ffffff',
      fillOpacity: 1,
    });
    originMarker.bindPopup(
      `<div style="font-size:12px;font-weight:700;">출발: ${escapeHtml(originCoordinate.name)}</div>`
    );
    originMarker.addTo(group);
  }, [originCoordinate, selectedPlace, darkMode]);

  // Render clickable tourism attraction markers
  useEffect(() => {
    const group = markersLayerRef.current;
    if (!group) return;
    group.clearLayers();

    for (const place of places) {
      const isSelected = place.id === selectedPlace.id;
      const nearby = nearbyTrafficByPlace[place.id];
      const status: TrafficGrade = nearby?.status ?? '원활';
      const statusColor = getGradeColor(status);

      const iconHtml = isSelected
        ? `<div style="display:flex;align-items:center;gap:6px;background:#1f4d3a;color:#fff;padding:6px 10px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap;box-shadow:0 6px 18px rgba(15,35,25,0.3);border:2px solid #fff;transform:translate(-50%,-100%);">
            <span style="width:8px;height:8px;border-radius:999px;background:${status === '원활' ? '#4ade80' : status === '지체' ? '#fbbf24' : '#f87171'};flex-shrink:0;"></span>
            <span>${escapeHtml(place.name)}</span>
          </div>`
        : `<div style="display:flex;align-items:center;gap:5px;background:${darkMode ? '#1e2822' : '#ffffff'};color:${darkMode ? '#edf2ee' : '#19211d'};padding:4px 8px;border-radius:999px;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 3px 10px rgba(15,35,25,0.18);border:1px solid ${darkMode ? 'rgba(255,255,255,0.16)' : 'rgba(25,33,29,0.12)'};transform:translate(-50%,-100%);cursor:pointer;">
            <span style="width:7px;height:7px;border-radius:999px;background:${statusColor};flex-shrink:0;"></span>
            <span>${escapeHtml(place.name)}</span>
          </div>`;

      const icon = L.divIcon({
        className: 'jinju-place-marker',
        html: iconHtml,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([place.lat, place.lng], {
        icon,
        zIndexOffset: isSelected ? 1000 : 100,
      });
      marker.on('click', () => onSelectPlace(place.id));
      marker.addTo(group);
    }
  }, [places, selectedPlace, nearbyTrafficByPlace, darkMode, onSelectPlace]);

  // Smooth pan when selectedPlace changes (skip initial mount since L.map already centered)
  useEffect(() => {
    if (!didMountPanRef.current) {
      didMountPanRef.current = true;
      return;
    }
    const map = mapRef.current;
    if (!map) return;
    safeFlyTo(selectedPlace.lat, selectedPlace.lng, Math.max(map.getZoom(), 13), 0.45);
  }, [selectedPlace.lat, selectedPlace.lng]);

  // Smooth pan when user clicks a specific road section from the congestion table
  useEffect(() => {
    if (!focusTarget) return;
    safeFlyTo(focusTarget.lat, focusTarget.lng, focusTarget.zoom, 0.5);
  }, [focusTarget]);

  const handleRecenterJinju = () => {
    safeFlyTo(35.184, 128.095, 12, 0.45);
  };

  const formattedTime = dataTimestamp
    ? new Date(dataTimestamp).toLocaleTimeString('ko-KR', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
    : null;

  return (
    <div className="flex flex-col gap-3">
      {/* Map Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex items-center gap-1 rounded-lg bg-[#eef1ed] p-1 dark:bg-[#232f28]"
          role="tablist"
          aria-label="지도 표시 필터"
        >
          {(
            [
              { id: 'all', label: '전체 도로' },
              { id: 'congested', label: '지체·정체만' },
              { id: 'places', label: '명소 중심' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={layerFilter === tab.id}
              onClick={() => setLayerFilter(tab.id)}
              className={`cursor-pointer whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                layerFilter === tab.id
                  ? 'bg-white text-[#19211d] shadow-xs dark:bg-[#141c17] dark:text-white'
                  : 'text-[#5b6660] hover:text-[#19211d] dark:text-[#9eaaa3] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHotspots((v) => !v)}
            className={`cursor-pointer whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              showHotspots && layerFilter !== 'places'
                ? 'border-amber-600/40 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-300'
                : 'border-[#dce2dd] bg-white text-[#5b6660] hover:text-[#19211d] dark:border-[#324038] dark:bg-[#1c2620] dark:text-[#9eaaa3]'
            }`}
          >
            혼잡 지점 {showHotspots ? '표시 중' : '숨김'}
          </button>

          <button
            type="button"
            onClick={handleRecenterJinju}
            className="cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md border border-[#dce2dd] bg-white px-2.5 py-1.5 text-xs font-medium text-[#3e4a44] hover:bg-[#f4f6f3] dark:border-[#324038] dark:bg-[#1c2620] dark:text-[#c7d2cb] dark:hover:bg-[#24312a]"
            title="진주 전체 보기"
          >
            <LocateFixed className="h-3.5 w-3.5" />
            진주 전체
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md border border-[#dce2dd] bg-white px-2.5 py-1.5 text-xs font-medium text-[#3e4a44] hover:bg-[#f4f6f3] disabled:opacity-60 dark:border-[#324038] dark:bg-[#1c2620] dark:text-[#c7d2cb] dark:hover:bg-[#24312a]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            새로고침
          </button>
        </div>
      </div>

      {/* Map Viewport */}
      <div className="relative h-[380px] w-full overflow-hidden rounded-xl border border-[#e2e7e2] bg-[#e9ede8] sm:h-[420px] dark:border-[#2c3831] dark:bg-[#18211c]">
        <div ref={containerRef} className="h-full w-full" aria-label="진주시 실시간 교통 및 관광지 지도" />

        {/* Subtle Legend Overlay */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-3 rounded-lg border border-black/10 bg-white/92 px-3 py-1.5 text-[11px] font-medium text-[#2c3631] backdrop-blur-sm dark:border-white/10 dark:bg-[#161f1a]/92 dark:text-[#d5dfd9]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-full bg-[#15803d]" />
            원활
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-full bg-[#d97706]" />
            지체
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-full bg-[#dc2626]" />
            정체
          </span>
          {formattedTime && (
            <span className="tabular-nums text-[#67726c] dark:text-[#96a39c]">
              · 기준 {formattedTime}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
