import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ITS_BASE = 'https://its.jinju.go.kr';
const PORT = Number(process.env.PORT) || 3000;
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

interface ItsSession {
  csrfToken: string;
  cookieHeader: string;
  expiresAt: number;
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

interface RoadLinkCompact {
  id: string;
  sectionId: string;
  sectionName: string;
  roadName: string;
  speed: number;
  limitSpeed: number | null;
  volume: number;
  occupancy: number;
  grade: '1' | '2' | '3';
  gradeName: string;
  coords: Array<[number, number]>; // [lat, lng]
}

interface SectionSummary {
  sectionId: string;
  sectionName: string;
  speed: number;
  gradeName: string;
  gradeColor: string;
  dataCnt: number;
  prcsgDt: number | null;
  centerLat: number | null;
  centerLng: number | null;
  roadNames: string[];
  linkCount: number;
  volume: number;
  occupancy: number;
}

let sessionCache: ItsSession | null = null;
const responseCache = new Map<string, CacheEntry<unknown>>();
let overviewInflight: Promise<Record<string, unknown>> | null = null;

function getCache<T>(key: string): T | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCache<T>(key: string, data: T, ttlMs: number): void {
  responseCache.set(key, { data, expiresAt: Date.now() + ttlMs });
}

function decodeHtmlEntities(input: string): string {
  return input
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&apos;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

function extractSetCookies(res: globalThis.Response): string {
  const headers = res.headers as Headers & { getSetCookie?: () => string[] };
  const rawList =
    typeof headers.getSetCookie === 'function'
      ? headers.getSetCookie()
      : res.headers.get('set-cookie')
        ? [res.headers.get('set-cookie') as string]
        : [];
  const pairs: string[] = [];
  for (const cookie of rawList) {
    const firstPart = cookie.split(';')[0]?.trim();
    if (firstPart) pairs.push(firstPart);
  }
  return pairs.join('; ');
}

async function acquireItsSession(forceRefresh = false): Promise<ItsSession> {
  if (!forceRefresh && sessionCache && Date.now() < sessionCache.expiresAt) {
    return sessionCache;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${ITS_BASE}/its/stt/view`, {
      method: 'GET',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Jinju ITS session HTTP ${res.status}`);
    }
    const html = await res.text();
    const match = html.match(/name="_csrf"\s+content="([^"]+)"/);
    if (!match?.[1]) {
      throw new Error('Could not find CSRF token on Jinju ITS page');
    }
    const cookieHeader = extractSetCookies(res);
    const session: ItsSession = {
      csrfToken: match[1],
      cookieHeader,
      expiresAt: Date.now() + 10 * 60 * 1000,
    };
    sessionCache = session;
    return session;
  } finally {
    clearTimeout(timer);
  }
}

const ALLOWED_ITS_PATHS = new Set<string>([
  '/its/dsh/selectPrcsgSection',
  '/its/dsh/selectRoadTrafficGeomList',
  '/its/dsh/selectUexInfo',
  '/its/dsh/selectWeatherInfo',
  '/its/dsh/selectCityInfo',
  '/its/dsh/selectIOPPerTime',
  '/its/gis/selectCongestedArea',
  '/its/stt/selectFilterDate',
  '/its/stt/selectFilterJinjuArea',
  '/its/stt/selectTrcMainSectionList',
  '/its/stt/selectIOPerDay',
  '/its/stt/selectIOPerTime',
  '/its/stt/selectTrcMainSectionPerDay',
  '/its/stt/selectTrcMainSectionPerTime',
]);

async function postIts(
  itsPath: string,
  payload: Record<string, string>,
  refererPath: string,
  timeoutMs = 15000,
  retried = false
): Promise<string> {
  if (!ALLOWED_ITS_PATHS.has(itsPath)) {
    throw new Error(`Disallowed ITS path: ${itsPath}`);
  }
  const session = await acquireItsSession(retried);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${ITS_BASE}${itsPath}`, {
      method: 'POST',
      headers: {
        'User-Agent': USER_AGENT,
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        'X-CSRF-TOKEN': session.csrfToken,
        Cookie: session.cookieHeader,
        Referer: `${ITS_BASE}${refererPath}`,
        Accept: 'application/json, text/plain, */*',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const text = await res.text();
    const looksLikeHtml = text.trimStart().startsWith('<!DOCTYPE') || text.trimStart().startsWith('<html') || text.trimStart().startsWith('<link');

    if ((!res.ok || looksLikeHtml) && !retried) {
      return postIts(itsPath, payload, refererPath, timeoutMs, true);
    }
    if (!res.ok) {
      throw new Error(`ITS ${itsPath} HTTP ${res.status}`);
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function postItsJson<T>(
  itsPath: string,
  payload: Record<string, string>,
  refererPath: string,
  fallback: T,
  timeoutMs = 15000
): Promise<T> {
  try {
    const text = await postIts(itsPath, payload, refererPath, timeoutMs);
    if (!text.trim()) return fallback;
    const trimmed = text.trim();
    if (trimmed.startsWith('<')) return fallback;
    return JSON.parse(trimmed) as T;
  } catch {
    return fallback;
  }
}

function parseRoadTrafficGeoJson(rawText: string): {
  links: RoadLinkCompact[];
  centroidBySectionName: Map<
    string,
    {
      latSum: number;
      lngSum: number;
      count: number;
      roadNames: Set<string>;
      sectionId: string;
      volumeSum: number;
      occupancySum: number;
      linkCount: number;
    }
  >;
  linkGradeCounts: { smooth: number; slow: number; congested: number };
  uniqueSectionCount: number;
  latestDate: string | null;
} {
  const linkGradeCounts = { smooth: 0, slow: 0, congested: 0 };
  const centroidBySectionName = new Map<
    string,
    {
      latSum: number;
      lngSum: number;
      count: number;
      roadNames: Set<string>;
      sectionId: string;
      volumeSum: number;
      occupancySum: number;
      linkCount: number;
    }
  >();
  const links: RoadLinkCompact[] = [];
  let latestDate: string | null = null;
  const uniqueSections = new Set<string>();

  if (!rawText || rawText.trimStart().startsWith('<')) {
    return { links, centroidBySectionName, linkGradeCounts, uniqueSectionCount: 0, latestDate };
  }

  let decoded = rawText.trim();
  if (decoded.startsWith('"') && decoded.endsWith('"')) {
    decoded = JSON.parse(decoded) as string;
  }
  decoded = decodeHtmlEntities(decoded);

  const geo = JSON.parse(decoded) as {
    features?: Array<{
      geometry?: {
        type?: string;
        coordinates?: unknown;
      };
      properties?: Record<string, string | number | null | undefined>;
    }>;
  };

  const features = Array.isArray(geo.features) ? geo.features : [];
  for (const f of features) {
    const props = f.properties ?? {};
    const geom = f.geometry;
    if (!geom || geom.type !== 'LineString' || !Array.isArray(geom.coordinates)) continue;

    const coords: Array<[number, number]> = [];
    for (const pt of geom.coordinates) {
      if (Array.isArray(pt) && pt.length >= 2) {
        const lng = Number(pt[0]);
        const lat = Number(pt[1]);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          coords.push([Number(lat.toFixed(5)), Number(lng.toFixed(5))]);
        }
      }
    }
    if (coords.length < 2) continue;

    const sectionId = String(props.prcsgSctnId ?? '').trim();
    const rawSectionName = String(props.prcsgSctnNm ?? '').trim();
    const sectionName = rawSectionName === 'null' ? '' : rawSectionName;
    const rawRoadName = String(props.roadNm ?? '').trim();
    const roadName = rawRoadName === 'null' ? '' : rawRoadName;
    const speed = Number(props.spd ?? 0);
    const maxLimitRaw = Number(props.maxLimitSpd);
    const limitSpeed = Number.isFinite(maxLimitRaw) && maxLimitRaw > 0 ? maxLimitRaw : null;
    const volume = Number(props.trfvlm ?? 0);
    const occupancy = Number(props.ocprt ?? 0);
    const gradeRaw = String(props.trfGrd ?? '1');
    const gradeNameRaw = String(props.trfGrdNm ?? '원활').trim();

    let grade: '1' | '2' | '3' = '1';
    if (gradeNameRaw === '정체' || gradeRaw === '3') {
      grade = '3';
      linkGradeCounts.congested += 1;
    } else if (gradeNameRaw === '지체' || gradeRaw === '2') {
      grade = '2';
      linkGradeCounts.slow += 1;
    } else {
      grade = '1';
      linkGradeCounts.smooth += 1;
    }

    if (props.prcsgDt && String(props.prcsgDt) !== 'null') {
      latestDate = String(props.prcsgDt);
    }

    if (sectionName) {
      uniqueSections.add(sectionName);
      let agg = centroidBySectionName.get(sectionName);
      if (!agg) {
        agg = {
          latSum: 0,
          lngSum: 0,
          count: 0,
          roadNames: new Set<string>(),
          sectionId,
          volumeSum: 0,
          occupancySum: 0,
          linkCount: 0,
        };
        centroidBySectionName.set(sectionName, agg);
      }
      const mid = coords[Math.floor(coords.length / 2)];
      if (mid) {
        agg.latSum += mid[0];
        agg.lngSum += mid[1];
        agg.count += 1;
      }
      if (roadName) agg.roadNames.add(roadName);
      if (Number.isFinite(volume)) agg.volumeSum += volume;
      if (Number.isFinite(occupancy)) agg.occupancySum += occupancy;
      agg.linkCount += 1;
      if (!agg.sectionId && sectionId) agg.sectionId = sectionId;
    }

    links.push({
      id: String(props.linkId ?? links.length),
      sectionId,
      sectionName: sectionName || roadName || '진주시 도로',
      roadName: roadName || '주요도로',
      speed: Number.isFinite(speed) ? Number(speed.toFixed(1)) : 0,
      limitSpeed,
      volume: Number.isFinite(volume) ? volume : 0,
      occupancy: Number.isFinite(occupancy) ? Number(occupancy.toFixed(1)) : 0,
      grade,
      gradeName: grade === '3' ? '정체' : grade === '2' ? '지체' : '원활',
      coords,
    });
  }

  return {
    links,
    centroidBySectionName,
    linkGradeCounts,
    uniqueSectionCount: uniqueSections.size,
    latestDate,
  };
}

async function fetchOverviewData(): Promise<Record<string, unknown>> {
  const cached = getCache<Record<string, unknown>>('overview');
  if (cached) return cached;

  if (overviewInflight) return overviewInflight;

  overviewInflight = (async () => {
    const [
      rawSections,
      rawGeomText,
      rawCongested,
      rawIncidents,
      rawWeather,
      rawCityInfo,
      rawFilterDate,
      rawJinjuAreas,
      rawMainSectionList,
      rawHourlyIO,
    ] = await Promise.all([
      postItsJson<Array<Record<string, unknown>>>('/its/dsh/selectPrcsgSection', {}, '/its/dsh/view', []),
      postIts('/its/dsh/selectRoadTrafficGeomList', {}, '/its/dsh/view', 20000).catch(() => ''),
      postItsJson<Array<Record<string, unknown>>>('/its/gis/selectCongestedArea', {}, '/its/dsh/view', []),
      postItsJson<Array<Record<string, unknown>>>('/its/dsh/selectUexInfo', {}, '/its/dsh/view', []),
      postItsJson<Array<Record<string, unknown>>>('/its/dsh/selectWeatherInfo', {}, '/its/dsh/view', []),
      postItsJson<Array<Record<string, unknown>>>('/its/dsh/selectCityInfo', {}, '/its/dsh/view', []),
      postItsJson<{ filterDate?: { startYear?: string; startDay?: string; endDay?: string } }>(
        '/its/stt/selectFilterDate',
        {},
        '/its/stt/view',
        {}
      ),
      postItsJson<Array<{ cdId: string; cdNm: string }>>('/its/stt/selectFilterJinjuArea', {}, '/its/stt/view', []),
      postItsJson<Array<{ prcsgSctnId: string; prcsgSctnNm: string }>>(
        '/its/stt/selectTrcMainSectionList',
        {},
        '/its/stt/view',
        []
      ),
      postItsJson<
        Array<{
          dt: string;
          inputCnt: number;
          outputCnt: number;
          oneWeekAgoInputCnt: number;
          oneWeekAgoOutputCnt: number;
        }>
      >('/its/dsh/selectIOPPerTime', {}, '/its/dsh/view', []),
    ]);

    const sectionIdByName = new Map<string, string>();
    for (const s of rawMainSectionList) {
      if (s.prcsgSctnNm && s.prcsgSctnId) {
        sectionIdByName.set(String(s.prcsgSctnNm).trim(), String(s.prcsgSctnId).trim());
      }
    }

    const parsedGeom = parseRoadTrafficGeoJson(rawGeomText);

    const sections: SectionSummary[] = rawSections.map((s) => {
      const name = String(s.sctnNm ?? '').trim();
      const agg = parsedGeom.centroidBySectionName.get(name);
      const centerLat = agg && agg.count > 0 ? Number((agg.latSum / agg.count).toFixed(5)) : null;
      const centerLng = agg && agg.count > 0 ? Number((agg.lngSum / agg.count).toFixed(5)) : null;
      const sectionId = sectionIdByName.get(name) ?? agg?.sectionId ?? '';
      return {
        sectionId,
        sectionName: name,
        speed: Number(s.spd ?? 0),
        gradeName: String(s.trfGrdNm ?? '원활'),
        gradeColor: String(s.trfGrdColor ?? 'green'),
        dataCnt: Number(s.dataCnt ?? 0),
        prcsgDt: typeof s.prcsgDt === 'number' ? s.prcsgDt : null,
        centerLat,
        centerLng,
        roadNames: agg ? Array.from(agg.roadNames) : [],
        linkCount: agg?.linkCount ?? 0,
        volume: agg && agg.linkCount > 0 ? Math.round(agg.volumeSum / agg.linkCount) : 0,
        occupancy: agg && agg.linkCount > 0 ? Number((agg.occupancySum / agg.linkCount).toFixed(1)) : 0,
      };
    });

    const smoothCount = sections.filter((s) => s.gradeName === '원활').length;
    const slowCount = sections.filter((s) => s.gradeName === '지체').length;
    const congestedCount = sections.filter((s) => s.gradeName === '정체').length;
    const avgSpeed =
      sections.length > 0
        ? Number((sections.reduce((sum, s) => sum + s.speed, 0) / sections.length).toFixed(1))
        : 0;

    // Parse compact weather
    const weatherMap = new Map<string, string>();
    let weatherTime: string | null = null;
    for (const w of rawWeather) {
      const div = String(w.wtcaDiv ?? '');
      if (div && w.obsrInfo !== undefined && !weatherMap.has(div)) {
        weatherMap.set(div, String(w.obsrInfo));
      }
      if (!weatherTime && w.obsrDtDetail) {
        weatherTime = String(w.obsrDtDetail);
      }
    }

    const congestedAreas = rawCongested
      .map((c) => ({
        id: String(c.fcltsId ?? ''),
        lat: Number(c.lat),
        lng: Number(c.lon),
        cnt: Number(c.cnt ?? 0),
        ratio: Number(c.ratio ?? 0),
        prcsgDt: typeof c.prcsgDt === 'number' ? c.prcsgDt : null,
      }))
      .filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lng) && c.cnt > 0)
      .sort((a, b) => b.cnt - a.cnt)
      .slice(0, 60);

    const cityInfo: Record<string, string> = {};
    for (const item of rawCityInfo) {
      const key = String(item.paramAnnexId ?? '');
      if (key) cityInfo[key] = String(item.paramVal ?? '');
    }

    const latestTimestamp =
      sections.find((s) => s.prcsgDt !== null)?.prcsgDt ?? Date.now();

    const payload = {
      source: 'https://its.jinju.go.kr/its/stt/view',
      fetchedAt: new Date().toISOString(),
      dataTimestamp: latestTimestamp,
      liveConnected: sections.length > 0 || parsedGeom.links.length > 0,
      summary: {
        totalSections: sections.length,
        smoothCount,
        slowCount,
        congestedCount,
        avgSpeed,
        linkGradeCounts: parsedGeom.linkGradeCounts,
        totalLinks: parsedGeom.links.length,
        uniqueRoadSections: parsedGeom.uniqueSectionCount,
        incidentCount: rawIncidents.length,
        latestDate: parsedGeom.latestDate,
      },
      weather: {
        sky: weatherMap.get('SKY') ?? null,
        temperature: weatherMap.get('TMP') ?? weatherMap.get('T1H') ?? null,
        humidity: weatherMap.get('REH') ?? null,
        rainType: weatherMap.get('PTY') ?? null,
        updatedAt: weatherTime,
      },
      cityInfo: {
        population: cityInfo.TOT_POP_CNT ? Number(cityInfo.TOT_POP_CNT) : null,
        vehicles: cityInfo.TOT_CAR_CNT ? Number(cityInfo.TOT_CAR_CNT) : null,
        passengerCars: cityInfo.PASSENGER_CAR_CNT ? Number(cityInfo.PASSENGER_CAR_CNT) : null,
      },
      filterDate: rawFilterDate.filterDate ?? {
        startYear: '2026',
        startDay: '2026-12-01',
        endDay: '2026-12-23',
      },
      areas: rawJinjuAreas.sort((a, b) => Number(a.cdId) - Number(b.cdId)),
      mainSections: rawMainSectionList,
      sections,
      roadLinks: parsedGeom.links,
      congestedAreas,
      incidents: rawIncidents.map((inc, idx) => ({
        id: String(inc.unxpId ?? inc.id ?? idx),
        title: String(inc.unxpTypeNm ?? inc.title ?? '도로 돌발정보'),
        description: String(inc.unxpCn ?? inc.descr ?? inc.message ?? ''),
        location: String(inc.roadNm ?? inc.locNm ?? ''),
        lat: Number.isFinite(Number(inc.lat)) ? Number(inc.lat) : null,
        lng: Number.isFinite(Number(inc.lon ?? inc.lng)) ? Number(inc.lon ?? inc.lng) : null,
        startTime: String(inc.ocrnDt ?? inc.startTime ?? ''),
      })),
      hourlyIO: rawHourlyIO.map((h) => ({
        hour: String(h.dt ?? ''),
        inputCnt: Number(h.inputCnt ?? 0),
        outputCnt: Number(h.outputCnt ?? 0),
        lastWeekInputCnt: Number(h.oneWeekAgoInputCnt ?? 0),
        lastWeekOutputCnt: Number(h.oneWeekAgoOutputCnt ?? 0),
      })),
    };

    if (payload.liveConnected) {
      setCache('overview', payload, 2 * 60 * 1000);
    }
    return payload;
  })();

  try {
    return await overviewInflight;
  } finally {
    overviewInflight = null;
  }
}

const DATE_RE = /^\d{8}$/;
const ID_RE = /^\d{1,10}$/;

const app = express();
app.use(express.json());

// Basic security headers (no X-Frame-Options so AI Studio iframe preview works)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.get('/api/traffic/overview', async (_req: Request, res: Response) => {
  try {
    const data = await fetchOverviewData();
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json(data);
  } catch (err) {
    console.error('Failed to fetch Jinju ITS overview:', err);
    res.status(502).json({
      error: '진주시 ITS 교통정보를 불러오지 못했습니다.',
      liveConnected: false,
    });
  }
});

app.get('/api/traffic/stt/io', async (req: Request, res: Response) => {
  const startDate = String(req.query.startDate ?? '').replaceAll('-', '');
  const endDate = String(req.query.endDate ?? '').replaceAll('-', '');
  const subType = String(req.query.subType ?? '1').trim();

  if (!DATE_RE.test(startDate) || !DATE_RE.test(endDate) || !ID_RE.test(subType)) {
    res.status(400).json({ error: '조회 날짜 또는 권역 코드 형식이 올바르지 않습니다.' });
    return;
  }

  const cacheKey = `stt_io_${startDate}_${endDate}_${subType}`;
  const cached = getCache<Record<string, unknown>>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  try {
    const param = { startDate, endDate, sttType: '1', subType };
    const [daily, hourly] = await Promise.all([
      postItsJson<Record<string, unknown>>('/its/stt/selectIOPerDay', param, '/its/stt/view', {}),
      postItsJson<Array<{ category: string; inputCnt: number; outputCnt: number }>>(
        '/its/stt/selectIOPerTime',
        param,
        '/its/stt/view',
        []
      ),
    ]);

    const result = {
      startDate,
      endDate,
      subType,
      daily: {
        inflowCount: Number(daily.iflwVhclCnt ?? 0),
        inflowAvgSpeed: Number(daily.iflwAvgSpd ?? 0),
        outflowCount: Number(daily.oflwVhclCnt ?? 0),
        outflowAvgSpeed: Number(daily.oflwAvgSpd ?? 0),
      },
      hourly: hourly.map((item) => ({
        hour: `${String(item.category ?? '00').padStart(2, '0')}시`,
        rawHour: Number(item.category ?? 0),
        inputCnt: Number(item.inputCnt ?? 0),
        outputCnt: Number(item.outputCnt ?? 0),
        totalCnt: Number(item.inputCnt ?? 0) + Number(item.outputCnt ?? 0),
      })),
    };
    setCache(cacheKey, result, 10 * 60 * 1000);
    res.json(result);
  } catch (err) {
    console.error('Failed to fetch Jinju STT IO:', err);
    res.status(502).json({ error: '유출입 통계를 불러오지 못했습니다.' });
  }
});

app.get('/api/traffic/stt/section', async (req: Request, res: Response) => {
  const startDate = String(req.query.startDate ?? '').replaceAll('-', '');
  const endDate = String(req.query.endDate ?? '').replaceAll('-', '');
  const sectionId = String(req.query.sectionId ?? '').trim();

  if (!DATE_RE.test(startDate) || !DATE_RE.test(endDate) || !ID_RE.test(sectionId)) {
    res.status(400).json({ error: '조회 날짜 또는 구간 ID 형식이 올바르지 않습니다.' });
    return;
  }

  const cacheKey = `stt_sec_${startDate}_${endDate}_${sectionId}`;
  const cached = getCache<Record<string, unknown>>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  try {
    const param = { startDate, endDate, sttType: '2', subType: sectionId, prcsgSctnId: sectionId };
    const [daily, hourly] = await Promise.all([
      postItsJson<Record<string, unknown>>('/its/stt/selectTrcMainSectionPerDay', param, '/its/stt/view', {}),
      postItsJson<Array<{ category: string; avgClctCnt: number }>>(
        '/its/stt/selectTrcMainSectionPerTime',
        param,
        '/its/stt/view',
        []
      ),
    ]);

    const result = {
      startDate,
      endDate,
      sectionId,
      daily: {
        volume: Number(daily.trfvlm ?? 0),
        avgSpeed: Number(daily.spd ?? 0),
      },
      hourly: hourly.map((item) => ({
        hour: `${String(item.category ?? '00').padStart(2, '0')}시`,
        rawHour: Number(item.category ?? 0),
        volume: Number(item.avgClctCnt ?? 0),
      })),
    };
    setCache(cacheKey, result, 10 * 60 * 1000);
    res.json(result);
  } catch (err) {
    console.error('Failed to fetch Jinju STT section:', err);
    res.status(502).json({ error: '구간별 시간대 통계를 불러오지 못했습니다.' });
  }
});

app.get('/api/geocode', async (req: Request, res: Response) => {
  const q = String(req.query.q ?? '').trim();
  if (!q || q.length > 80) {
    res.status(400).json({ error: '올바른 검색어를 입력해주세요.' });
    return;
  }

  const cacheKey = `geo_${q}`;
  const cached = getCache<{ lat: number; lng: number; displayName: string }>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=kr&q=${encodeURIComponent(`${q} 대한민국`)}`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'JinjuTravelTrafficGuide/1.0',
        'Accept-Language': 'ko',
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      res.status(502).json({ error: '위치 검색에 실패했습니다.' });
      return;
    }
    const results = (await response.json()) as Array<{ lat?: string; lon?: string; display_name?: string }>;
    if (!results.length || !results[0].lat || !results[0].lon) {
      res.status(404).json({ error: '검색된 위치가 없습니다.' });
      return;
    }
    const data = {
      lat: Number(results[0].lat),
      lng: Number(results[0].lon),
      displayName: String(results[0].display_name ?? q),
    };
    setCache(cacheKey, data, 60 * 60 * 1000);
    res.json(data);
  } catch {
    res.status(502).json({ error: '위치 검색 중 오류가 발생했습니다.' });
  } finally {
    clearTimeout(timer);
  }
});

const distPath = path.resolve(__dirname, 'dist');
const isProd = process.env.NODE_ENV === 'production' || (fs.existsSync(distPath) && !process.env.npm_lifecycle_event?.includes('dev'));

if (isProd && fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (_req: Request, res: Response) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
} else {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Jinju Travel & Traffic Guide running on http://localhost:${PORT}`);
});
