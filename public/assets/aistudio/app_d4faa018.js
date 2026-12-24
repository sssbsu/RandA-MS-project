const places = [
  {
    name: "진주성",
    category: "역사 · 성곽",
    address: "경상남도 진주시 남강로 626",
    lat: 35.1890,
    lng: 128.0780,
    description: "임진왜란 진주대첩의 현장으로 촉석루와 성곽, 남강 전망을 함께 만날 수 있는 진주의 대표 사적입니다.",
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/78/Jinjuseong_Fortress_02_-_Gongbukmun_Gate.jpg/900px-Jinjuseong_Fortress_02_-_Gongbukmun_Gate.jpg",
    photoCredit: "Bernard Gagnon / Wikimedia Commons (CC0)",
    photoSource: "https://commons.wikimedia.org/wiki/File:Jinjuseong_Fortress_02_-_Gongbukmun_Gate.jpg"
  },
  {
    name: "진주남강유등축제",
    category: "축제 · 야경",
    address: "경상남도 진주시 남강로 일원",
    lat: 35.1877,
    lng: 128.0724,
    description: "남강과 진주성 일대에서 열리는 진주의 대표 가을 축제입니다. 유등 전시와 야간 경관으로 잘 알려져 있습니다.",
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d8/Jinju_namgang_lantern_festival.jpg/900px-Jinju_namgang_lantern_festival.jpg",
    photoCredit: "Asfreeas / Wikimedia Commons (CC BY 3.0)",
    photoSource: "https://commons.wikimedia.org/wiki/File:Jinju_namgang_lantern_festival.jpg"
  },
  {
    name: "진양호 일주도로",
    category: "자연 · 드라이브",
    address: "경상남도 진주시 판문동 진양호 일원",
    lat: 35.1762,
    lng: 128.0350,
    description: "진양호와 주변 산자락을 따라 이어지는 드라이브·자전거 코스입니다. 호수 풍경과 노을을 감상할 수 있습니다.",
    image: "https://tong.visitkorea.or.kr/cms/resource/49/3069949_image2_1.JPG",
    photoCredit: "한국관광공사 관광사진",
    photoSource: "https://korean.visitkorea.or.kr/"
  },
  {
    name: "국립진주박물관",
    category: "문화 · 박물관",
    address: "경상남도 진주시 남강로 626-35",
    lat: 35.1877,
    lng: 128.0775,
    description: "진주성과 함께 둘러보기 좋은 국립박물관으로, 임진왜란과 진주 지역의 역사·유물을 전시합니다.",
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/18/The_Jinju_National_Museum.jpg/900px-The_Jinju_National_Museum.jpg",
    photoCredit: "kangbyeongkee / Wikimedia Commons (CC BY 3.0)",
    photoSource: "https://commons.wikimedia.org/wiki/File:The_Jinju_National_Museum.jpg"
  },
  {
    name: "촉석루",
    category: "역사 · 누각",
    address: "경상남도 진주시 남강로 626",
    lat: 35.1894,
    lng: 128.0819,
    description: "남강 절벽 위에 자리한 진주성의 대표 누각입니다. 남강과 의암을 바라보는 풍경으로 유명합니다.",
    image: "https://tong.visitkorea.or.kr/cms/resource/99/2367499_image2_1.jpg",
    photoCredit: "한국관광공사 관광사진",
    photoSource: "https://korean.visitkorea.or.kr/"
  },
  {
    name: "청곡사",
    category: "사찰 · 문화재",
    address: "경상남도 진주시 금산면 월아산로1440번길 138",
    lat: 35.1902,
    lng: 128.1812,
    description: "월아산 자락의 유서 깊은 사찰로, 대웅전과 국보 괘불탱 등 여러 문화재를 만날 수 있습니다.",
    image: "https://tong.visitkorea.or.kr/cms/resource/94/2367494_image2_1.jpg",
    photoCredit: "한국관광공사 관광사진",
    photoSource: "https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=127113"
  },
  {
    name: "진주 음악분수대",
    category: "남강 · 야경",
    address: "경상남도 진주시 남강로 542",
    lat: 35.1857,
    lng: 128.0757,
    description: "남강 둔치에서 음악과 조명에 맞춘 분수 공연을 감상할 수 있는 야간 명소입니다.",
    image: "https://tong.visitkorea.or.kr/cms/resource/38/211638_image2_1.jpg",
    photoCredit: "한국관광공사 관광사진",
    photoSource: "https://korean.visitkorea.or.kr/"
  },
  {
    name: "진치령터널",
    category: "산책 · 자전거",
    address: "경상남도 진주시 가좌동 857-1",
    lat: 35.1563,
    lng: 128.1046,
    description: "옛 철도 터널을 산책·자전거 길로 정비한 곳으로, 조명과 포토존을 따라 걸을 수 있습니다.",
    image: "https://tong.visitkorea.or.kr/cms/resource/47/2792447_image2_1.jpg",
    photoCredit: "한국관광공사 관광사진",
    photoSource: "https://korean.visitkorea.or.kr/"
  },
  {
    name: "월아산 숲속의 진주",
    category: "숲 · 체험",
    address: "경상남도 진주시 진성면 달음산로 313",
    lat: 35.1999,
    lng: 128.1941,
    description: "월아산 자연 속에서 숲 체험, 산림 레포츠, 산책을 즐길 수 있는 산림복합문화공간입니다.",
    image: "https://tong.visitkorea.or.kr/cms/resource/69/4043869_image3_1.jpg",
    photoCredit: "한국관광공사 관광사진",
    photoSource: "https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=4054475"
  },
  {
    name: "진주익룡발자국전시관",
    category: "화석 · 전시",
    address: "경상남도 진주시 내동면 유수길 75",
    lat: 35.1687,
    lng: 128.0350,
    description: "진주에서 발견된 백악기 익룡과 공룡 발자국 화석을 전시하는 가족·어린이 체험형 전시관입니다.",
    image: "https://tong.visitkorea.or.kr/cms/resource/38/4093638_image2_1.jpg",
    photoCredit: "한국관광공사 관광사진",
    photoSource: "https://korean.visitkorea.or.kr/"
  },
  {
    name: "금호지",
    category: "호수 · 산책",
    address: "경상남도 진주시 금산면 금산순환로587번길",
    lat: 35.2076,
    lng: 128.1535,
    description: "산책로와 호수 풍경을 즐길 수 있는 금산면의 수변 휴식 공간입니다.",
    image: "https://tong.visitkorea.or.kr/cms/resource/60/3451260_image3_1.jpg",
    photoCredit: "한국관광공사 관광사진",
    photoSource: "https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=127114"
  },
  {
    name: "두방사",
    category: "사찰 · 역사",
    address: "경상남도 진주시 문산읍 동부로781번길 267",
    lat: 35.1881,
    lng: 128.1917,
    description: "월아산 인근의 고즈넉한 사찰로 숲길 산책과 함께 둘러보기 좋습니다.",
    image: "https://tong.visitkorea.or.kr/cms/resource/05/3040805_image3_1.jpg",
    photoCredit: "한국관광공사 관광사진",
    photoSource: "https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=304694"
  }
];

const koreaLocations = {
  "서울": { lat: 37.5665, lng: 126.9780 },
  "서울역": { lat: 37.5547, lng: 126.9707 },
  "부산": { lat: 35.1796, lng: 129.0756 },
  "부산역": { lat: 35.1151, lng: 129.0414 },
  "대전": { lat: 36.3504, lng: 127.3845 },
  "대전역": { lat: 36.3322, lng: 127.4349 },
  "대구": { lat: 35.8714, lng: 128.6014 },
  "대구역": { lat: 35.8773, lng: 128.6263 },
  "광주": { lat: 35.1595, lng: 126.8526 },
  "광주송정역": { lat: 35.1468, lng: 126.7917 },
  "인천": { lat: 37.4563, lng: 126.7052 },
  "인천공항": { lat: 37.4602, lng: 126.4407 },
  "창원": { lat: 35.2280, lng: 128.6811 },
  "김해": { lat: 35.2286, lng: 128.8893 },
  "사천": { lat: 35.0034, lng: 128.0637 },
  "진주": { lat: 35.1800, lng: 128.1076 },
  "진주역": { lat: 35.1785, lng: 128.1193 }
};

let selectedPlaceIndex = 0;
let originCoordinate = null;
let originName = "";

const destinationSelect = document.querySelector("#destination");
places.forEach((place, index) => {
  const option = document.createElement("option");
  option.value = index;
  option.textContent = place.name;
  destinationSelect.appendChild(option);
});

const placeCards = document.querySelector("#placeCards");

function renderCards() {
  placeCards.innerHTML = "";
  places.forEach((place, index) => {
    const card = document.createElement("button");
    card.className = `place-card ${index === selectedPlaceIndex ? "active" : ""}`;
    card.type = "button";
    card.innerHTML = `<img src="${place.image}" alt="${place.name}" loading="lazy"><div class="place-card-info"><span>${place.category}</span><strong>${place.name}</strong></div>`;
    card.addEventListener("click", () => selectPlace(index));
    placeCards.appendChild(card);
  });
}

function selectPlace(index) {
  selectedPlaceIndex = (index + places.length) % places.length;
  const place = places[selectedPlaceIndex];
  destinationSelect.value = selectedPlaceIndex;
  document.querySelector("#detailImage").src = place.image;
  document.querySelector("#detailImage").alt = place.name;
  document.querySelector("#imageCount").textContent = `${selectedPlaceIndex + 1} / ${places.length}`;
  document.querySelector("#detailCategory").textContent = place.category;
  document.querySelector("#detailTitle").textContent = place.name;
  document.querySelector("#detailAddress").textContent = place.address;
  document.querySelector("#detailDescription").textContent = place.description;
  document.querySelector("#photoCredit").textContent = place.photoCredit;
  document.querySelector("#photoSource").href = place.photoSource;
  document.querySelector("#routeDestinationLabel").textContent = place.name;
  document.querySelector("#mapBadge").textContent = place.name;
  document.querySelector("#mapFrame").src =
    `https://www.openstreetmap.org/export/embed.html?bbox=${place.lng - 0.018}%2C${place.lat - 0.012}%2C${place.lng + 0.018}%2C${place.lat + 0.012}&layer=mapnik&marker=${place.lat}%2C${place.lng}`;
  renderCards();
  updateRouteSummary();
}

function haversine(lat1, lon1, lat2, lon2) {
  const r = 6371;
  const toRad = deg => deg * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDuration(minutes) {
  if (minutes < 60) return `약 ${Math.max(1, Math.round(minutes))}분`;
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  return rest ? `약 ${hours}시간 ${rest}분` : `약 ${hours}시간`;
}

function updateRouteSummary() {
  const place = places[selectedPlaceIndex];
  const transport = document.querySelector('input[name="transport"]:checked').value;
  const iconMap = {
    transit: '<svg viewBox="0 0 24 24"><path d="M6 17h12M7 17v2M17 17v2M6 5h12l1 3v7H5V8l1-3Zm2 3h8"/></svg>',
    driving: '<svg viewBox="0 0 24 24"><path d="m5 16-1 2v2h3l1-2h8l1 2h3v-2l-1-2-2-7H7l-2 7Zm2-4h10l1 3H6l1-3Z"/></svg>',
    walking: '<svg viewBox="0 0 24 24"><circle cx="13" cy="4" r="2"/><path d="m10 21 2-6-3-3 2-5 4 3 3 1M12 15l4 6M9 12l-3 3"/></svg>',
    cycling: '<svg viewBox="0 0 24 24"><circle cx="6" cy="17" r="4"/><circle cx="18" cy="17" r="4"/><path d="m6 17 4-7 4 7H6l3-4h6l3 4M10 10h4l2-3"/></svg>'
  };
  document.querySelector("#summaryIcon").innerHTML = iconMap[transport];

  if (!originCoordinate) {
    document.querySelector("#routeTime").textContent = "출발지를 입력하세요";
    document.querySelector("#routeDistance").textContent = "-";
    document.querySelector("#routeOriginLabel").textContent = "출발지 미선택";
    return;
  }

  const distance = haversine(originCoordinate.lat, originCoordinate.lng, place.lat, place.lng);
  document.querySelector("#routeDistance").textContent = distance < 1 ? `${Math.round(distance * 1000)} m` : `${distance.toFixed(1)} km`;
  document.querySelector("#routeOriginLabel").textContent = originName;

  let minutes;
  if (transport === "driving") minutes = distance / 65 * 60 + 15;
  if (transport === "transit") minutes = distance < 25 ? distance / 20 * 60 + 20 : distance / 55 * 60 + 45;
  if (transport === "walking") minutes = distance / 4.5 * 60;
  if (transport === "cycling") minutes = distance / 15 * 60;

  document.querySelector("#routeTime").textContent = formatDuration(minutes);
  updateProviderLinks();
}

async function geocodeOrigin(query) {
  const matchedKey = Object.keys(koreaLocations).find(key => query.includes(key));
  if (matchedKey) return koreaLocations[matchedKey];

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=kr&q=${encodeURIComponent(query + " 대한민국")}`;
    const response = await fetch(url, { headers: { "Accept-Language": "ko" } });
    const results = await response.json();
    if (results.length) return { lat: Number(results[0].lat), lng: Number(results[0].lon) };
  } catch (_) {}
  return koreaLocations["진주"];
}

function updateProviderLinks() {
  const origin = originName || "진주";
  const destination = places[selectedPlaceIndex].name + ", 진주시";
  document.querySelector("#naverRoute").onclick = () => window.open(`https://map.naver.com/p/search/${encodeURIComponent(destination)}?c=15,0,0,0,dh`, "_blank");
  document.querySelector("#kakaoRoute").onclick = () => window.open(`https://map.kakao.com/link/to/${encodeURIComponent(destination)},${places[selectedPlaceIndex].lat},${places[selectedPlaceIndex].lng}`, "_blank");
  document.querySelector("#googleRoute").onclick = () => {
    const transport = document.querySelector('input[name="transport"]:checked').value;
    const mode = { transit: "transit", driving: "driving", walking: "walking", cycling: "bicycling" }[transport];
    window.open(`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&travelmode=${mode}`, "_blank");
  };
  document.querySelector("#detailMapButton").onclick = () => window.open(`https://www.google.com/maps/search/?api=1&query=${places[selectedPlaceIndex].lat},${places[selectedPlaceIndex].lng}`, "_blank");
}

document.querySelector("#routeForm").addEventListener("submit", async event => {
  event.preventDefault();
  const input = document.querySelector("#origin");
  const query = input.value.trim();
  if (!query) {
    input.focus();
    input.placeholder = "출발지를 입력해주세요";
    return;
  }

  const submitButton = document.querySelector(".search-button");
  submitButton.innerHTML = "찾는 중...";
  originName = query;
  originCoordinate = await geocodeOrigin(query);
  submitButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></svg> 길찾기';
  updateRouteSummary();
});

destinationSelect.addEventListener("change", () => selectPlace(Number(destinationSelect.value)));
document.querySelectorAll('input[name="transport"]').forEach(input => input.addEventListener("change", updateRouteSummary));
document.querySelector("#prevPlace").addEventListener("click", () => selectPlace(selectedPlaceIndex - 1));
document.querySelector("#nextPlace").addEventListener("click", () => selectPlace(selectedPlaceIndex + 1));
document.querySelector("#favoriteButton").addEventListener("click", event => event.currentTarget.classList.toggle("active"));
document.querySelector("#themeButton").addEventListener("click", () => document.body.classList.toggle("dark"));

renderCards();
selectPlace(0);
