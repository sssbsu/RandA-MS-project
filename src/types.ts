export type TransportMode = 'transit' | 'driving' | 'walking' | 'cycling';

export type TrafficGrade = '원활' | '지체' | '정체';

export type PlaceFilterCategory = '전체' | '역사 · 문화' | '자연 · 산책' | '야경 · 축제' | '즐겨찾기';

export interface Place {
  id: string;
  name: string;
  category: string;
  filterGroup: Exclude<PlaceFilterCategory, '전체' | '즐겨찾기'>;
  address: string;
  lat: number;
  lng: number;
  description: string;
  image: string;
  photoCredit: string;
  photoSource: string;
  preferredSectionNames: string[];
  accentTone: string;
}

export interface RoadLinkCompact {
  id: string;
  sectionId: string;
  sectionName: string;
  roadName: string;
  speed: number;
  limitSpeed: number | null;
  volume: number;
  occupancy: number;
  grade: '1' | '2' | '3';
  gradeName: TrafficGrade;
  coords: Array<[number, number]>;
}

export interface SectionSummary {
  sectionId: string;
  sectionName: string;
  speed: number;
  gradeName: TrafficGrade;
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

export interface CongestedArea {
  id: string;
  lat: number;
  lng: number;
  cnt: number;
  ratio: number;
  prcsgDt: number | null;
}

export interface TrafficIncident {
  id: string;
  title: string;
  description: string;
  location: string;
  lat: number | null;
  lng: number | null;
  startTime: string;
}

export interface HourlyIOPoint {
  hour: string;
  inputCnt: number;
  outputCnt: number;
  lastWeekInputCnt: number;
  lastWeekOutputCnt: number;
}

export interface JinjuAreaOption {
  cdId: string;
  cdNm: string;
}

export interface MainSectionOption {
  prcsgSctnId: string;
  prcsgSctnNm: string;
}

export interface TrafficOverviewResponse {
  source: string;
  fetchedAt: string;
  dataTimestamp: number;
  liveConnected: boolean;
  summary: {
    totalSections: number;
    smoothCount: number;
    slowCount: number;
    congestedCount: number;
    avgSpeed: number;
    linkGradeCounts: {
      smooth: number;
      slow: number;
      congested: number;
    };
    totalLinks: number;
    uniqueRoadSections: number;
    incidentCount: number;
    latestDate: string | null;
  };
  weather: {
    sky: string | null;
    temperature: string | null;
    humidity: string | null;
    rainType: string | null;
    updatedAt: string | null;
  };
  cityInfo: {
    population: number | null;
    vehicles: number | null;
    passengerCars: number | null;
  };
  filterDate: {
    startYear: string;
    startDay: string;
    endDay: string;
  };
  areas: JinjuAreaOption[];
  mainSections: MainSectionOption[];
  sections: SectionSummary[];
  roadLinks: RoadLinkCompact[];
  congestedAreas: CongestedArea[];
  incidents: TrafficIncident[];
  hourlyIO: HourlyIOPoint[];
}

export interface SttIOResponse {
  startDate: string;
  endDate: string;
  subType: string;
  daily: {
    inflowCount: number;
    inflowAvgSpeed: number;
    outflowCount: number;
    outflowAvgSpeed: number;
  };
  hourly: Array<{
    hour: string;
    rawHour: number;
    inputCnt: number;
    outputCnt: number;
    totalCnt: number;
  }>;
}

export interface SttSectionResponse {
  startDate: string;
  endDate: string;
  sectionId: string;
  daily: {
    volume: number;
    avgSpeed: number;
  };
  hourly: Array<{
    hour: string;
    rawHour: number;
    volume: number;
  }>;
}

export interface NearbyTrafficInfo {
  placeId: string;
  status: TrafficGrade;
  avgSpeed: number;
  delayFactor: number;
  sections: Array<SectionSummary & { distanceKm: number }>;
  congestedCount: number;
  slowCount: number;
  smoothCount: number;
}
