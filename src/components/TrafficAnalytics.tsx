import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  HourlyIOPoint,
  JinjuAreaOption,
  MainSectionOption,
  Place,
  SttIOResponse,
  SttSectionResponse,
} from '../types';
import { computeBestAndPeakHours } from '../utils/traffic';

type AnalyticsTab = 'section' | 'io' | 'recent';

interface TrafficAnalyticsProps {
  selectedPlace: Place;
  defaultSectionId: string | null;
  mainSections: MainSectionOption[];
  areas: JinjuAreaOption[];
  filterDate: { startDay: string; endDay: string };
  recentHourlyIO: HourlyIOPoint[];
  darkMode: boolean;
}

export function TrafficAnalytics({
  selectedPlace,
  defaultSectionId,
  mainSections,
  areas,
  filterDate,
  recentHourlyIO,
  darkMode,
}: TrafficAnalyticsProps) {
  const [tab, setTab] = useState<AnalyticsTab>('section');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('');
  const [selectedAreaId, setSelectedAreaId] = useState<string>('1');
  const [startDay, setStartDay] = useState<string>(filterDate.startDay || '2026-12-01');
  const [endDay, setEndDay] = useState<string>(filterDate.endDay || '2026-12-23');

  const [sectionData, setSectionData] = useState<SttSectionResponse | null>(null);
  const [ioData, setIoData] = useState<SttIOResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync date defaults once live filterDate arrives
  useEffect(() => {
    if (filterDate.startDay && filterDate.endDay) {
      setStartDay(filterDate.startDay);
      setEndDay(filterDate.endDay);
    }
  }, [filterDate.startDay, filterDate.endDay]);

  // Sync selected corridor when user chooses a different tourist attraction
  useEffect(() => {
    if (defaultSectionId) {
      setSelectedSectionId(defaultSectionId);
    } else if (!selectedSectionId && mainSections.length > 0) {
      setSelectedSectionId(mainSections[0].prcsgSctnId);
    }
  }, [defaultSectionId, mainSections, selectedSectionId]);

  // Fetch STT section statistics from Jinju ITS proxy
  useEffect(() => {
    if (tab !== 'section' || !selectedSectionId) return;
    const sDate = startDay.replaceAll('-', '');
    const eDate = endDay.replaceAll('-', '');
    if (sDate.length !== 8 || eDate.length !== 8) return;

    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/traffic/stt/section?startDate=${sDate}&endDate=${eDate}&sectionId=${selectedSectionId}`)
      .then((res) => {
        if (!res.ok) throw new Error('통계 조회에 실패했습니다.');
        return res.json() as Promise<SttSectionResponse>;
      })
      .then((json) => {
        if (!cancelled) setSectionData(json);
      })
      .catch(() => {
        if (!cancelled) setError('진주시 ITS 구간 통계를 불러오지 못했습니다.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [tab, selectedSectionId, startDay, endDay]);

  // Fetch STT regional inflow/outflow statistics
  useEffect(() => {
    if (tab !== 'io' || !selectedAreaId) return;
    const sDate = startDay.replaceAll('-', '');
    const eDate = endDay.replaceAll('-', '');
    if (sDate.length !== 8 || eDate.length !== 8) return;

    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/traffic/stt/io?startDate=${sDate}&endDate=${eDate}&subType=${selectedAreaId}`)
      .then((res) => {
        if (!res.ok) throw new Error('유출입 통계 조회에 실패했습니다.');
        return res.json() as Promise<SttIOResponse>;
      })
      .then((json) => {
        if (!cancelled) setIoData(json);
      })
      .catch(() => {
        if (!cancelled) setError('진주시 ITS 권역 통계를 불러오지 못했습니다.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [tab, selectedAreaId, startDay, endDay]);

  const sectionStats = useMemo(() => {
    if (!sectionData?.hourly?.length) return { best: null, peak: null };
    return computeBestAndPeakHours(
      sectionData.hourly.map((h) => ({ hour: h.hour, value: h.volume, rawHour: h.rawHour }))
    );
  }, [sectionData]);

  const ioStats = useMemo(() => {
    if (!ioData?.hourly?.length) return { best: null, peak: null };
    return computeBestAndPeakHours(
      ioData.hourly.map((h) => ({ hour: h.hour, value: h.totalCnt, rawHour: h.rawHour }))
    );
  }, [ioData]);

  const selectedSectionName =
    mainSections.find((s) => s.prcsgSctnId === selectedSectionId)?.prcsgSctnNm ?? '주요 구간';
  const selectedAreaName =
    areas.find((a) => a.cdId === selectedAreaId)?.cdNm ?? '진주시 주요';

  const gridStroke = darkMode ? '#29352e' : '#e7ece8';
  const axisColor = darkMode ? '#8d9b93' : '#6f7b74';
  const tooltipStyle = {
    backgroundColor: darkMode ? '#18221c' : '#ffffff',
    borderColor: darkMode ? '#2f3d35' : '#dce2dd',
    borderRadius: '8px',
    fontSize: '12px',
    color: darkMode ? '#eef3ef' : '#19211d',
  };

  return (
    <section id="analytics" className="mx-auto max-w-[1180px] px-4 py-12 sm:px-6">
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#2c6a51] dark:text-[#7bc4a3]">
            진주시 ITS 교통통계 분석
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#19211d] dark:text-white">
            언제 방문하면 덜 막힐까요?
          </h2>
          <p className="mt-1 text-sm text-[#616c66] dark:text-[#98a69e]">
            선택한 명소({selectedPlace.name}) 인근 구간 및 진주시 권역별 시간대 통행량 통계입니다.
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 self-start rounded-lg bg-[#edf0ec] p-1 dark:bg-[#1f2923]"
          role="tablist"
          aria-label="교통 통계 종류"
        >
          {(
            [
              { id: 'section', label: '구간별 시간대' },
              { id: 'io', label: '권역 유출입' },
              { id: 'recent', label: '오늘 vs 지난주' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`cursor-pointer whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === item.id
                  ? 'bg-white text-[#19211d] shadow-xs dark:bg-[#121814] dark:text-white'
                  : 'text-[#5b6660] hover:text-[#19211d] dark:text-[#9eaaa3] dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[#e3e7e3] bg-white p-5 sm:p-6 dark:border-[#2a362f] dark:bg-[#18211c]">
        {/* Controls Row */}
        {tab !== 'recent' && (
          <div className="mb-6 flex flex-wrap items-end gap-3 border-b border-[#edf0ed] pb-5 dark:border-[#26332c]">
            {tab === 'section' ? (
              <label className="flex flex-col gap-1.5">
                <span className="text-[11px] font-semibold text-[#647069] dark:text-[#96a49c]">
                  분석 구간
                </span>
                <select
                  value={selectedSectionId}
                  onChange={(e) => setSelectedSectionId(e.target.value)}
                  className="h-9 min-w-[210px] rounded-lg border border-[#dce2dd] bg-white px-3 text-xs font-medium text-[#19211d] outline-none focus:border-[#2c6a51] dark:border-[#324038] dark:bg-[#1f2923] dark:text-white"
                >
                  {mainSections.map((s) => (
                    <option key={s.prcsgSctnId} value={s.prcsgSctnId}>
                      {s.prcsgSctnNm}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="flex flex-col gap-1.5">
                <span className="text-[11px] font-semibold text-[#647069] dark:text-[#96a49c]">
                  조회 권역
                </span>
                <select
                  value={selectedAreaId}
                  onChange={(e) => setSelectedAreaId(e.target.value)}
                  className="h-9 min-w-[160px] rounded-lg border border-[#dce2dd] bg-white px-3 text-xs font-medium text-[#19211d] outline-none focus:border-[#2c6a51] dark:border-[#324038] dark:bg-[#1f2923] dark:text-white"
                >
                  {areas.map((a) => (
                    <option key={a.cdId} value={a.cdId}>
                      {a.cdNm}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold text-[#647069] dark:text-[#96a49c]">
                시작일
              </span>
              <input
                type="date"
                value={startDay}
                max={endDay}
                onChange={(e) => setStartDay(e.target.value)}
                className="h-9 rounded-lg border border-[#dce2dd] bg-white px-3 text-xs tabular-nums text-[#19211d] outline-none focus:border-[#2c6a51] dark:border-[#324038] dark:bg-[#1f2923] dark:text-white"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold text-[#647069] dark:text-[#96a49c]">
                종료일
              </span>
              <input
                type="date"
                value={endDay}
                min={startDay}
                onChange={(e) => setEndDay(e.target.value)}
                className="h-9 rounded-lg border border-[#dce2dd] bg-white px-3 text-xs tabular-nums text-[#19211d] outline-none focus:border-[#2c6a51] dark:border-[#324038] dark:bg-[#1f2923] dark:text-white"
              />
            </label>

            <span className="ml-auto text-xs text-[#717d76] dark:text-[#96a49c]">
              데이터 제공: 진주시 ITS 통계 (/its/stt/view)
            </span>
          </div>
        )}

        {/* Key Summary Strip */}
        {tab === 'section' && sectionData && (
          <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="border-b border-[#edf0ed] pb-3 sm:border-b-0 sm:pb-0 dark:border-[#26332c]">
              <p className="text-[11px] text-[#6d7972] dark:text-[#96a49c]">일평균 통행량</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#19211d] dark:text-white">
                {sectionData.daily.volume.toLocaleString()}
                <span className="ml-1 text-xs font-medium text-[#76827b]">대</span>
              </p>
            </div>
            <div className="border-b border-[#edf0ed] pb-3 sm:border-b-0 sm:pb-0 dark:border-[#26332c]">
              <p className="text-[11px] text-[#6d7972] dark:text-[#96a49c]">기간 평균 속도</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#19211d] dark:text-white">
                {sectionData.daily.avgSpeed}
                <span className="ml-1 text-xs font-medium text-[#76827b]">km/h</span>
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#6d7972] dark:text-[#96a49c]">가장 한산한 주간 시간</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {sectionStats.best ? sectionStats.best.hour : '-'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#6d7972] dark:text-[#96a49c]">가장 붐비는 시간</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
                {sectionStats.peak ? sectionStats.peak.hour : '-'}
              </p>
            </div>
          </div>
        )}

        {tab === 'io' && ioData && (
          <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <p className="text-[11px] text-[#6d7972] dark:text-[#96a49c]">일평균 유입 ({selectedAreaName})</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#19211d] dark:text-white">
                {ioData.daily.inflowCount.toLocaleString()}
                <span className="ml-1 text-xs font-medium text-[#76827b]">대</span>
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#6d7972] dark:text-[#96a49c]">일평균 유출</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#19211d] dark:text-white">
                {ioData.daily.outflowCount.toLocaleString()}
                <span className="ml-1 text-xs font-medium text-[#76827b]">대</span>
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#6d7972] dark:text-[#96a49c]">유입 / 유출 평균속도</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#19211d] dark:text-white">
                {ioData.daily.inflowAvgSpeed} / {ioData.daily.outflowAvgSpeed}
                <span className="ml-1 text-xs font-medium text-[#76827b]">km/h</span>
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#6d7972] dark:text-[#96a49c]">한산 추천 시간</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {ioStats.best ? ioStats.best.hour : '-'}
              </p>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Chart Area */}
        <div className="h-[290px] w-full">
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-[#6b7770] dark:text-[#96a49c]">
              진주시 ITS 통계를 불러오는 중입니다...
            </div>
          ) : tab === 'section' && sectionData?.hourly?.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={sectionData.hourly}
                margin={{ top: 10, right: 12, left: 4, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="jinjuVolumeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1f4d3a" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#1f4d3a" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="hour"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => (v >= 10000 ? `${(v / 10000).toFixed(0)}만` : v.toLocaleString())}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown) => [`${Number(value).toLocaleString()}건`, `${selectedSectionName} 통행량`]}
                />
                <Area
                  type="monotone"
                  dataKey="volume"
                  stroke={darkMode ? '#6ec49e' : '#1f4d3a'}
                  strokeWidth={2.2}
                  fill="url(#jinjuVolumeFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : tab === 'io' && ioData?.hourly?.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ioData.hourly} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="hour"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => (v >= 10000 ? `${(v / 10000).toFixed(0)}만` : v.toLocaleString())}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown, name: unknown) => [
                    `${Number(value).toLocaleString()}대`,
                    name === 'inputCnt' ? '유입' : '유출',
                  ]}
                />
                <Bar dataKey="inputCnt" name="inputCnt" fill="#1f4d3a" radius={[3, 3, 0, 0]} />
                <Bar dataKey="outputCnt" name="outputCnt" fill="#82a696" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : tab === 'recent' && recentHourlyIO.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={recentHourlyIO} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="hour"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => v.toLocaleString()}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown, name: unknown) => {
                    const labels: Record<string, string> = {
                      inputCnt: '오늘 유입',
                      outputCnt: '오늘 유출',
                      lastWeekInputCnt: '지난주 유입',
                    };
                    return [`${Number(value).toLocaleString()}대`, labels[String(name)] ?? String(name)];
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="inputCnt"
                  stroke="#1f4d3a"
                  strokeWidth={2}
                  fill="#1f4d3a"
                  fillOpacity={0.14}
                />
                <Area
                  type="monotone"
                  dataKey="outputCnt"
                  stroke="#c7a96b"
                  strokeWidth={2}
                  fill="#c7a96b"
                  fillOpacity={0.1}
                />
                <Area
                  type="monotone"
                  dataKey="lastWeekInputCnt"
                  stroke="#7b8d84"
                  strokeDasharray="4 4"
                  strokeWidth={1.6}
                  fill="none"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-[#6b7770] dark:text-[#96a49c]">
              표시할 시간대 통계 데이터가 없습니다.
            </div>
          )}
        </div>

        {/* Helpful Insight Line */}
        {tab === 'section' && sectionStats.best && sectionStats.peak && (
          <p className="mt-4 border-t border-[#edf0ed] pt-3 text-xs leading-relaxed text-[#55615b] dark:border-[#26332c] dark:text-[#a2b0a8]">
            최근 기간({startDay} ~ {endDay}) <strong className="text-[#19211d] dark:text-white">{selectedSectionName}</strong> 구간은 주간(09~20시) 중{' '}
            <strong className="text-emerald-700 dark:text-emerald-400">{sectionStats.best.hour}</strong>에 통행량이 가장 적고,{' '}
            <strong className="text-amber-700 dark:text-amber-400">{sectionStats.peak.hour}</strong>에 가장 혼잡했습니다.
          </p>
        )}
      </div>
    </section>
  );
}
