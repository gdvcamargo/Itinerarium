// Gazetteer embutido (offline). Nome em português, nome local/inglês para busca, país ISO2, lat, lng.
export interface City {
  name: string;
  alt: string;
  country: string;
  lat: number;
  lng: number;
}

const RAW: [string, string, string, number, number][] = [
  // China
  ['Pequim', 'Beijing 北京', 'CN', 39.9042, 116.4074],
  ['Xangai', 'Shanghai 上海', 'CN', 31.2304, 121.4737],
  ["Xi'an", 'Xian 西安', 'CN', 34.3416, 108.9398],
  ['Chengdu', '成都', 'CN', 30.5728, 104.0668],
  ['Chongqing', '重庆', 'CN', 29.563, 106.5516],
  ['Cantão', 'Guangzhou 广州', 'CN', 23.1291, 113.2644],
  ['Shenzhen', '深圳', 'CN', 22.5431, 114.0579],
  ['Hangzhou', '杭州', 'CN', 30.2741, 120.1551],
  ['Suzhou', '苏州', 'CN', 31.2989, 120.5853],
  ['Nanquim', 'Nanjing 南京', 'CN', 32.0603, 118.7969],
  ['Guilin', '桂林', 'CN', 25.2736, 110.29],
  ['Yangshuo', '阳朔', 'CN', 24.7781, 110.4966],
  ['Zhangjiajie', '张家界', 'CN', 29.117, 110.4792],
  ['Kunming', '昆明', 'CN', 25.0389, 102.7183],
  ['Lijiang', '丽江', 'CN', 26.8721, 100.2299],
  ['Dali', '大理', 'CN', 25.6065, 100.2676],
  ['Lhasa', '拉萨', 'CN', 29.652, 91.1721],
  ['Harbin', '哈尔滨', 'CN', 45.8038, 126.535],
  ['Qingdao', '青岛', 'CN', 36.0671, 120.3826],
  ['Xiamen', '厦门', 'CN', 24.4798, 118.0894],
  ['Luoyang', '洛阳', 'CN', 34.6197, 112.454],
  ['Pingyao', '平遥', 'CN', 37.2, 112.18],
  ['Datong', '大同', 'CN', 40.0768, 113.3001],
  ['Leshan', '乐山', 'CN', 29.5521, 103.7656],
  ['Emeishan', 'Mount Emei 峨眉山', 'CN', 29.6012, 103.4846],
  ['Huangshan', 'Yellow Mountain 黄山', 'CN', 29.7147, 118.3375],
  ['Wuhan', '武汉', 'CN', 30.5928, 114.3055],
  ['Changsha', '长沙', 'CN', 28.2282, 112.9388],
  ['Tianjin', '天津', 'CN', 39.3434, 117.3616],
  ['Dunhuang', '敦煌', 'CN', 40.1421, 94.6618],
  ['Ürümqi', 'Urumqi 乌鲁木齐', 'CN', 43.8256, 87.6168],
  ['Kashgar', '喀什', 'CN', 39.4704, 75.9898],
  ['Sanya', '三亚', 'CN', 18.2528, 109.512],
  ['Shangri-La', '香格里拉', 'CN', 27.8256, 99.7068],
  ['Jiuzhaigou', '九寨沟', 'CN', 33.2601, 103.9187],
  ['Zhangye', '张掖', 'CN', 38.9259, 100.4498],
  ['Chongqing Wulong', 'Wulong 武隆', 'CN', 29.3255, 107.7604],
  ['Hong Kong', '香港', 'HK', 22.3193, 114.1694],
  ['Macau', '澳門', 'MO', 22.1987, 113.5439],
  // Japão
  ['Tóquio', 'Tokyo 東京', 'JP', 35.6762, 139.6503],
  ['Quioto', 'Kyoto 京都', 'JP', 35.0116, 135.7681],
  ['Osaka', '大阪', 'JP', 34.6937, 135.5023],
  ['Nara', '奈良', 'JP', 34.6851, 135.8048],
  ['Hiroshima', '広島', 'JP', 34.3853, 132.4553],
  ['Miyajima', 'Itsukushima 宮島', 'JP', 34.2959, 132.3198],
  ['Kanazawa', '金沢', 'JP', 36.5613, 136.6562],
  ['Takayama', '高山', 'JP', 36.1461, 137.2522],
  ['Hakone', '箱根', 'JP', 35.2324, 139.1069],
  ['Nikko', '日光', 'JP', 36.7199, 139.6982],
  ['Kamakura', '鎌倉', 'JP', 35.3192, 139.5467],
  ['Yokohama', '横浜', 'JP', 35.4437, 139.638],
  ['Nagoya', '名古屋', 'JP', 35.1815, 136.9066],
  ['Kobe', '神戸', 'JP', 34.6901, 135.1955],
  ['Himeji', '姫路', 'JP', 34.8151, 134.6853],
  ['Fukuoka', '福岡', 'JP', 33.5904, 130.4017],
  ['Sapporo', '札幌', 'JP', 43.0618, 141.3545],
  ['Okinawa (Naha)', 'Naha 那覇', 'JP', 26.2124, 127.6809],
  ['Monte Fuji (Kawaguchiko)', 'Fuji Kawaguchiko 河口湖', 'JP', 35.4983, 138.7689],
  ['Matsumoto', '松本', 'JP', 36.238, 137.972],
  ['Sendai', '仙台', 'JP', 38.2682, 140.8694],
  // Coreia, Taiwan, Sudeste Asiático
  ['Seul', 'Seoul 서울', 'KR', 37.5665, 126.978],
  ['Busan', '부산', 'KR', 35.1796, 129.0756],
  ['Jeju', '제주', 'KR', 33.4996, 126.5312],
  ['Taipé', 'Taipei 台北', 'TW', 25.033, 121.5654],
  ['Tainan', '台南', 'TW', 22.9999, 120.227],
  ['Bangkok', 'กรุงเทพ', 'TH', 13.7563, 100.5018],
  ['Chiang Mai', 'เชียงใหม่', 'TH', 18.7883, 98.9853],
  ['Phuket', 'ภูเก็ต', 'TH', 7.8804, 98.3923],
  ['Hanói', 'Hanoi', 'VN', 21.0278, 105.8342],
  ['Ho Chi Minh', 'Saigon', 'VN', 10.8231, 106.6297],
  ['Hoi An', 'Hội An', 'VN', 15.8801, 108.338],
  ['Singapura', 'Singapore', 'SG', 1.3521, 103.8198],
  ['Ulan Bator', 'Ulaanbaatar', 'MN', 47.8864, 106.9057],
  // Origens comuns
  ['São Paulo (GRU)', 'Guarulhos Sao Paulo', 'BR', -23.4356, -46.4731],
  ['Rio de Janeiro (GIG)', 'Galeao Rio', 'BR', -22.809, -43.2506],
  ['Houston (IAH)', 'Houston IAH Texas', 'US', 29.9902, -95.3368],
  ['Dallas (DFW)', 'Dallas DFW Texas', 'US', 32.8998, -97.0403],
  ['Los Angeles (LAX)', 'LAX', 'US', 33.9416, -118.4085],
  ['Nova York (JFK)', 'New York JFK', 'US', 40.6413, -73.7781],
  ['San Francisco (SFO)', 'SFO', 'US', 37.6213, -122.379],
  ['Chicago (ORD)', 'ORD', 'US', 41.9742, -87.9073],
];

export const CITIES: City[] = RAW.map(([name, alt, country, lat, lng]) => ({ name, alt, country, lat, lng }));

function norm(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

export function searchCities(q: string, limit = 8): City[] {
  const n = norm(q.trim());
  if (!n) return [];
  const scored: [number, City][] = [];
  for (const c of CITIES) {
    const a = norm(c.name);
    const b = norm(c.alt);
    let s = -1;
    if (a.startsWith(n)) s = 3;
    else if (b.startsWith(n)) s = 2;
    else if (a.includes(n) || b.includes(n)) s = 1;
    if (s >= 0) scored.push([s, c]);
  }
  return scored.sort((x, y) => y[0] - x[0]).slice(0, limit).map((x) => x[1]);
}

export function nearestCity(lat: number, lng: number, maxKm = 80): City | undefined {
  let best: City | undefined;
  let bestD = Infinity;
  for (const c of CITIES) {
    const d = Math.hypot(c.lat - lat, (c.lng - lng) * Math.cos((lat * Math.PI) / 180)) * 111;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return bestD <= maxKm ? best : undefined;
}
