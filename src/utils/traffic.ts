import type {
  NearbyTrafficInfo,
  Place,
  SectionSummary,
  TrafficGrade,
  TransportMode,
} from '../types';

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const r = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistance(distanceKm: number): string {
  if (distanceKm < 1) return `${Math.round(distanceKm * 1000)} m`;
  return `${distanceKm.toFixed(1)} km`;
}

export function formatDuration(minutes: number): string {
  const rounded = Math.max(1, Math.round(minutes));
  if (rounded < 60) return `약 ${rounded}분`;
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return rest ? `약 ${hours}시간 ${rest}분` : `약 ${hours}시간`;
}

export function formatKoreanTime(timestamp: number | string | null | undefined): string {
  if (!timestamp) return '-';
  const date = typeof timestamp === 'number' ? new Date(timestamp) : new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatKoreanDateTime(timestamp: number | string | null | undefined): string {
  if (!timestamp) return '-';
  const date = typeof timestamp === 'number' ? new Date(timestamp) : new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('ko-KR', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function getGradeColor(grade: TrafficGrade | string): string {
  if (grade === '정체' || grade === '3') return '#dc2626';
  if (grade === '지체' || grade === '2') return '#d97706';
  return '#15803d';
}

export function getGradeTextClass(grade: TrafficGrade | string): string {
  if (grade === '정체' || grade === '3') return 'text-red-700 dark:text-red-400';
  if (grade === '지체' || grade === '2') return 'text-amber-700 dark:text-amber-400';
  return 'text-emerald-700 dark:text-emerald-400';
}

export function computeNearbyTraffic(
  place: Place,
  sections: SectionSummary[]
): NearbyTrafficInfo {
  if (!sections.length) {
    return {
      placeId: place.id,
      status: '원활',
      avgSpeed: 0,
      delayFactor: 1,
      sections: [],
      congestedCount: 0,
      slowCount: 0,
      smoothCount: 0,
    };
  }

  const withDist = sections
    .filter((s) => s.centerLat !== null && s.centerLng !== null)
    .map((s) => ({
      ...s,
      distanceKm: haversineKm(place.lat, place.lng, s.centerLat as number, s.centerLng as number),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const preferredMatches = place.preferredSectionNames
    .map((name) => withDist.find((s) => s.sectionName === name))
    .filter((item): item is SectionSummary & { distanceKm: number } => Boolean(item));

  const pickedMap = new Map<string, SectionSummary & { distanceKm: number }>();
  for (const s of preferredMatches) {
    pickedMap.set(s.sectionName, s);
  }
  for (const s of withDist) {
    if (pickedMap.size >= 4) break;
    if (!pickedMap.has(s.sectionName)) {
      pickedMap.set(s.sectionName, s);
    }
  }

  const picked = Array.from(pickedMap.values()).sort((a, b) => a.distanceKm - b.distanceKm);
  const congestedCount = picked.filter((s) => s.gradeName === '정체').length;
  const slowCount = picked.filter((s) => s.gradeName === '지체').length;
  const smoothCount = picked.filter((s) => s.gradeName === '원활').length;

  const avgSpeed =
    picked.length > 0
      ? Number((picked.reduce((sum, s) => sum + s.speed, 0) / picked.length).toFixed(1))
      : 0;

  let status: TrafficGrade = '원활';
  if (congestedCount > 0 || (slowCount >= 2 && avgSpeed < 22)) {
    status = '정체';
  } else if (slowCount > 0 || (avgSpeed > 0 && avgSpeed < 26)) {
    status = '지체';
  }

  // Delay factor applied to Jinju local entry segment when driving/transit
  let delayFactor = 1;
  if (status === '정체') delayFactor = 1.38;
  else if (status === '지체') delayFactor = 1.18;

  return {
    placeId: place.id,
    status,
    avgSpeed,
    delayFactor,
    sections: picked,
    congestedCount,
    slowCount,
    smoothCount,
  };
}

export function estimateRouteTime(
  distanceKm: number,
  mode: TransportMode,
  nearby: NearbyTrafficInfo | null
): {
  baseMinutes: number;
  adjustedMinutes: number;
  extraMinutes: number;
} {
  let baseMinutes = 0;
  if (mode === 'driving') {
    baseMinutes = distanceKm < 25 ? (distanceKm / 32) * 60 + 6 : (distanceKm / 68) * 60 + 12;
  } else if (mode === 'transit') {
    baseMinutes = distanceKm < 25 ? (distanceKm / 20) * 60 + 18 : (distanceKm / 55) * 60 + 42;
  } else if (mode === 'walking') {
    baseMinutes = (distanceKm / 4.5) * 60;
  } else {
    baseMinutes = (distanceKm / 15) * 60;
  }

  let extraMinutes = 0;
  if (nearby && (mode === 'driving' || mode === 'transit')) {
    const localPortion = Math.min(28, baseMinutes * 0.45);
    const localMultiplier = mode === 'driving' ? nearby.delayFactor : 1 + (nearby.delayFactor - 1) * 0.65;
    extraMinutes = Math.round(localPortion * (localMultiplier - 1));
  }

  return {
    baseMinutes: Math.round(baseMinutes),
    adjustedMinutes: Math.round(baseMinutes + extraMinutes),
    extraMinutes,
  };
}

export function findNearestPlaceName(
  lat: number | null,
  lng: number | null,
  places: Place[]
): { name: string; distanceKm: number } | null {
  if (lat === null || lng === null || !places.length) return null;
  let best: { name: string; distanceKm: number } | null = null;
  for (const place of places) {
    const d = haversineKm(lat, lng, place.lat, place.lng);
    if (!best || d < best.distanceKm) {
      best = { name: place.name, distanceKm: d };
    }
  }
  return best;
}

export function computeBestAndPeakHours<T extends { hour: string; value: number; rawHour: number }>(
  points: T[]
): { best: T | null; peak: T | null } {
  const daytime = points.filter((p) => p.rawHour >= 9 && p.rawHour <= 20 && p.value > 0);
  if (!daytime.length) {
    return { best: null, peak: null };
  }
  let best = daytime[0];
  let peak = daytime[0];
  for (const pt of daytime) {
    if (pt.value < best.value) best = pt;
    if (pt.value > peak.value) peak = pt;
  }
  return { best, peak };
}

export function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
