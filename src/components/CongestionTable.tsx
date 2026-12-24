import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowUpDown, MapPin, Search } from 'lucide-react';
import type { Place, SectionSummary, TrafficGrade, TrafficIncident } from '../types';
import { findNearestPlaceName, getGradeTextClass } from '../utils/traffic';

type SortKey = 'speedAsc' | 'speedDesc' | 'nameAsc';
type GradeFilter = '전체' | TrafficGrade;

interface CongestionTableProps {
  sections: SectionSummary[];
  incidents: TrafficIncident[];
  places: Place[];
  loading: boolean;
  onFocusSection: (section: SectionSummary) => void;
  onSelectPlaceByName: (name: string) => void;
}

export function CongestionTable({
  sections,
  incidents,
  places,
  loading,
  onFocusSection,
  onSelectPlaceByName,
}: CongestionTableProps) {
  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('전체');
  const [sortKey, setSortKey] = useState<SortKey>('speedAsc');

  const enrichedSections = useMemo(() => {
    return sections.map((section) => ({
      ...section,
      nearestPlace: findNearestPlaceName(section.centerLat, section.centerLng, places),
    }));
  }, [sections, places]);

  const counts = useMemo(() => {
    return {
      전체: sections.length,
      정체: sections.filter((s) => s.gradeName === '정체').length,
      지체: sections.filter((s) => s.gradeName === '지체').length,
      원활: sections.filter((s) => s.gradeName === '원활').length,
    };
  }, [sections]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedSections
      .filter((s) => (gradeFilter === '전체' ? true : s.gradeName === gradeFilter))
      .filter((s) => {
        if (!q) return true;
        return (
          s.sectionName.toLowerCase().includes(q) ||
          s.roadNames.some((r) => r.toLowerCase().includes(q)) ||
          (s.nearestPlace?.name.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        if (sortKey === 'speedAsc') return a.speed - b.speed;
        if (sortKey === 'speedDesc') return b.speed - a.speed;
        return a.sectionName.localeCompare(b.sectionName, 'ko');
      });
  }, [enrichedSections, gradeFilter, search, sortKey]);

  return (
    <section id="traffic" className="mx-auto max-w-[1180px] px-4 py-12 sm:px-6">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#2c6a51] dark:text-[#7bc4a3]">
            실시간 도로 소통 현황
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#19211d] dark:text-white">
            진주시 주요 구간 교통체증 정보
          </h2>
          <p className="mt-1 text-sm text-[#616c66] dark:text-[#98a69e]">
            구간을 클릭하면 상단 지도에서 해당 위치의 실시간 도로 흐름을 바로 확인할 수 있습니다.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7a867f]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="구간명, 도로명, 인접 명소 검색"
              className="h-9 w-56 rounded-lg border border-[#dce2dd] bg-white pl-9 pr-3 text-xs text-[#19211d] outline-none placeholder:text-[#89948e] focus:border-[#2c6a51] dark:border-[#324038] dark:bg-[#1a241e] dark:text-white dark:focus:border-[#6eb596]"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              setSortKey((prev) =>
                prev === 'speedAsc' ? 'speedDesc' : prev === 'speedDesc' ? 'nameAsc' : 'speedAsc'
              )
            }
            className="cursor-pointer inline-flex h-9 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-[#dce2dd] bg-white px-3 text-xs font-medium text-[#3e4a44] hover:bg-[#f4f6f3] dark:border-[#324038] dark:bg-[#1a241e] dark:text-[#c7d2cb] dark:hover:bg-[#233029]"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            {sortKey === 'speedAsc'
              ? '속도 낮은순'
              : sortKey === 'speedDesc'
                ? '속도 높은순'
                : '구간명순'}
          </button>
        </div>
      </div>

      {/* Interactive Status Filter Tabs */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 rounded-lg bg-[#edf0ec] p-1 dark:bg-[#1f2923]"
          role="tablist"
          aria-label="교통 등급 필터"
        >
          {(['전체', '정체', '지체', '원활'] as const).map((grade) => (
            <button
              key={grade}
              type="button"
              role="tab"
              aria-selected={gradeFilter === grade}
              onClick={() => setGradeFilter(grade)}
              className={`cursor-pointer whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold tabular-nums transition-colors ${
                gradeFilter === grade
                  ? 'bg-white text-[#19211d] shadow-xs dark:bg-[#121814] dark:text-white'
                  : 'text-[#5b6660] hover:text-[#19211d] dark:text-[#9eaaa3] dark:hover:text-white'
              }`}
            >
              {grade} {counts[grade]}
            </button>
          ))}
        </div>

        <span className="text-xs text-[#6e7a73] tabular-nums dark:text-[#96a49c]">
          출처: 진주시 ITS 실시간 구간 소통 데이터 · 표시 {filtered.length}개 구간
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Section Table */}
        <div className="overflow-hidden rounded-xl border border-[#e3e7e3] bg-white lg:col-span-2 dark:border-[#2a362f] dark:bg-[#18211c]">
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead className="sticky top-0 z-10 border-b border-[#e8ece8] bg-[#f8faf8] text-xs font-semibold text-[#606c65] dark:border-[#2a362f] dark:bg-[#1e2822] dark:text-[#a2b0a8]">
                <tr>
                  <th className="px-4 py-3">주요 구간</th>
                  <th className="px-4 py-3">상태</th>
                  <th className="px-4 py-3 text-right">평균 속도</th>
                  <th className="px-4 py-3 text-right">통행량</th>
                  <th className="px-4 py-3">인접 관광지</th>
                  <th className="px-4 py-3 text-right">지도</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eff2ef] dark:divide-[#243029]">
                {loading && sections.length === 0 ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-4 py-3.5" colSpan={6}>
                        <div className="h-4 w-3/4 rounded bg-[#edf0ec] dark:bg-[#233029]" />
                      </td>
                    </tr>
                  ))
                ) : filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-sm text-[#6b7770] dark:text-[#96a49c]"
                    >
                      조건에 맞는 도로 구간이 없습니다. 필터를 변경해보세요.
                    </td>
                  </tr>
                ) : (
                  filtered.map((section) => (
                    <tr
                      key={`${section.sectionId}-${section.sectionName}`}
                      className="transition-colors hover:bg-[#f6f8f6] dark:hover:bg-[#1f2a23]"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#19211d] dark:text-[#eef3ef]">
                          {section.sectionName}
                        </div>
                        {section.roadNames.length > 0 && (
                          <div className="text-[11px] text-[#75817a] dark:text-[#8f9d95]">
                            {section.roadNames.slice(0, 2).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`text-xs font-bold ${getGradeTextClass(section.gradeName)}`}>
                          {section.gradeName}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#19211d] dark:text-white">
                        {section.speed.toFixed(1)}{' '}
                        <span className="text-[11px] font-normal text-[#78847d]">km/h</span>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#4e5b54] dark:text-[#b4c0b9]">
                        {section.volume > 0 ? `${section.volume.toLocaleString()}대` : `${section.dataCnt}건`}
                      </td>
                      <td className="px-4 py-3">
                        {section.nearestPlace ? (
                          <button
                            type="button"
                            onClick={() => onSelectPlaceByName(section.nearestPlace!.name)}
                            className="cursor-pointer text-left text-xs font-medium text-[#1f4d3a] hover:underline dark:text-[#7ec6a5]"
                          >
                            {section.nearestPlace.name}
                            <span className="ml-1 text-[11px] font-normal tabular-nums text-[#7b8680] dark:text-[#8c9a92]">
                              {section.nearestPlace.distanceKm.toFixed(1)}km
                            </span>
                          </button>
                        ) : (
                          <span className="text-xs text-[#8b9590]">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onFocusSection(section)}
                          disabled={section.centerLat === null}
                          className="cursor-pointer inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium text-[#2c6a51] hover:bg-[#edf4f0] disabled:opacity-40 dark:text-[#7ec6a5] dark:hover:bg-[#24382f]"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          보기
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Live Unexpected Incidents Panel */}
        <div className="flex flex-col rounded-xl border border-[#e3e7e3] bg-white p-5 dark:border-[#2a362f] dark:bg-[#18211c]">
          <div className="flex items-center justify-between border-b border-[#edf0ed] pb-3 dark:border-[#27332c]">
            <h3 className="text-base font-bold text-[#19211d] dark:text-white">
              실시간 돌발상황
            </h3>
            <span className="text-xs font-semibold tabular-nums text-[#616c66] dark:text-[#96a49c]">
              {incidents.length}건
            </span>
          </div>

          {incidents.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#edf4f0] text-[#1f4d3a] dark:bg-[#21332a] dark:text-[#7ec6a5]">
                <AlertTriangle className="h-5 w-5" strokeWidth={1.7} />
              </div>
              <p className="text-sm font-semibold text-[#19211d] dark:text-white">
                현재 접수된 돌발상황이 없습니다
              </p>
              <p className="mt-1.5 max-w-[240px] text-xs leading-relaxed text-[#6b7770] dark:text-[#96a49c]">
                사고, 공사, 통제 정보가 진주시 ITS에 등록되면 이곳에 실시간으로 표시됩니다.
              </p>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-[#eff2ef] overflow-auto dark:divide-[#243029]">
              {incidents.map((inc) => (
                <li key={inc.id} className="py-3 first:pt-1">
                  <div className="text-xs font-bold text-red-700 dark:text-red-400">
                    {inc.title}
                  </div>
                  {inc.location && (
                    <div className="mt-0.5 text-sm font-semibold text-[#19211d] dark:text-white">
                      {inc.location}
                    </div>
                  )}
                  {inc.description && (
                    <p className="mt-1 text-xs leading-relaxed text-[#5c6761] dark:text-[#a2b0a8]">
                      {inc.description}
                    </p>
                  )}
                  {inc.startTime && (
                    <div className="mt-1 text-[11px] tabular-nums text-[#7a867f]">
                      발생: {inc.startTime}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          {/* Quick Slowest Warning Tip */}
          {sections.length > 0 && (
            <div className="mt-auto border-t border-[#edf0ed] pt-4 dark:border-[#27332c]">
              <p className="text-[11px] font-semibold text-[#606c65] dark:text-[#96a49c]">
                현재 가장 느린 주요 구간
              </p>
              <div className="mt-2 space-y-2">
                {[...sections]
                  .sort((a, b) => a.speed - b.speed)
                  .slice(0, 3)
                  .map((s) => (
                    <button
                      key={`slow-${s.sectionName}`}
                      type="button"
                      onClick={() => onFocusSection(s)}
                      className="cursor-pointer flex w-full items-center justify-between rounded-lg bg-[#f6f8f6] px-3 py-2 text-left transition-colors hover:bg-[#edf2ee] dark:bg-[#1f2923] dark:hover:bg-[#26342c]"
                    >
                      <span className="truncate pr-2 text-xs font-medium text-[#19211d] dark:text-[#e6ece8]">
                        {s.sectionName}
                      </span>
                      <span className={`shrink-0 text-xs font-bold tabular-nums ${getGradeTextClass(s.gradeName)}`}>
                        {s.speed.toFixed(1)} km/h
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
