import {
  Boat,
  Building,
  DistrictZone,
  GarageZone,
  PickupItem,
  RoadSegment,
  Roundabout,
  Tree,
  Umbrella,
  WATER_EDGE_X,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';

export const ROAD_WIDTH = 112;

export const ROADS_H: RoadSegment[] = [
  { orientation: 'h', coord: 260, start: 624, end: 3060, width: ROAD_WIDTH, name: 'Boulevard de la Liberté' },
  { orientation: 'h', coord: 760, start: 624, end: 3060, width: ROAD_WIDTH, name: 'Avenue du Lac' },
  { orientation: 'h', coord: 1240, start: 624, end: 3060, width: ROAD_WIDTH, name: "Avenue de l'UPRONA" },
  { orientation: 'h', coord: 1720, start: 624, end: 3060, width: ROAD_WIDTH, name: 'Boulevard du 28 Novembre' },
  { orientation: 'h', coord: 2160, start: 624, end: 3060, width: ROAD_WIDTH, name: 'Avenue du Port' },
];

export const ROADS_V: RoadSegment[] = [
  { orientation: 'v', coord: 680, start: 204, end: 2216, width: ROAD_WIDTH, name: 'Corniche Tanganyika' },
  { orientation: 'v', coord: 1180, start: 204, end: 2216, width: ROAD_WIDTH, name: 'Avenue de la Mission' },
  { orientation: 'v', coord: 1660, start: 204, end: 2216, width: ROAD_WIDTH, name: 'Avenue du Commerce' },
  { orientation: 'v', coord: 2220, start: 204, end: 2216, width: ROAD_WIDTH, name: 'Avenue de Bwiza' },
  { orientation: 'v', coord: 2780, start: 204, end: 2216, width: ROAD_WIDTH, name: 'Avenue de Rohero' },
];

export const ALL_ROADS: RoadSegment[] = [...ROADS_H, ...ROADS_V];

export const ROUNDABOUT: Roundabout = {
  cx: 1660,
  cy: 1240,
  innerR: 72,
  outerR: 156,
  name: "Place de l'Indépendance",
};

export const DISTRICTS: DistrictZone[] = [
  { name: 'Plage Saga · Ziwa Tanganyika', x: 0, y: 0, w: 740, h: 1500 },
  { name: 'Port de Bujumbura', x: 0, y: 1500, w: 1240, h: 900 },
  { name: 'Kamenge', x: 1240, y: 0, w: 1200, h: 740 },
  { name: 'Soko Kuu · Bwiza', x: 1850, y: 740, w: 760, h: 980 },
  { name: "Centre-Ville · Indépendance", x: 740, y: 740, w: 1110, h: 980 },
  { name: 'Rohero', x: 2440, y: 0, w: 760, h: 2400 },
  { name: 'Cotebu · Gara Kuu', x: 1240, y: 1720, w: 1200, h: 680 },
];

export const GARAGES: GarageZone[] = [
  {
    id: 'cotebu',
    label: 'Rangi & Gara Cotebu',
    x: 1850,
    y: 1825,
    w: 132,
    h: 96,
    cost: 5000,
  },
  {
    id: 'port',
    label: 'Gara ya Port',
    x: 845,
    y: 1825,
    w: 132,
    h: 96,
    cost: 5000,
  },
];

export const BUILDINGS: Building[] = [
  // === ROW 1 (y: 344 .. 676) ===
  // Col 1 (764 .. 1096): Beachfront Hotels & Cafés
  { x: 774, y: 360, w: 150, h: 120, height: 34, roofColor: '#E8DFCA', wallColor: '#C5B89E', style: 'colonial', label: 'Hotel Tanganyika', accent: '#0F766E' },
  { x: 944, y: 360, w: 145, h: 120, height: 28, roofColor: '#D97757', wallColor: '#E7D8C3', style: 'villa' },
  { x: 774, y: 510, w: 315, h: 135, height: 38, roofColor: '#CBD5E1', wallColor: '#94A3B8', style: 'modern', label: 'Club du Lac', accent: '#0284C7' },

  // Col 2 (1264 .. 1576): Kamenge West
  { x: 1272, y: 356, w: 135, h: 135, height: 24, roofColor: '#B45309', wallColor: '#E5D3B3', style: 'market', label: 'Duka la Kamenge' },
  { x: 1428, y: 356, w: 135, h: 135, height: 26, roofColor: '#3B82F6', wallColor: '#CBD5E1', style: 'colonial' },
  { x: 1272, y: 518, w: 135, h: 132, height: 20, roofColor: '#15803D', wallColor: '#FDE68A', style: 'market' },
  { x: 1428, y: 518, w: 135, h: 132, height: 24, roofColor: '#DC2626', wallColor: '#F5E6CA', style: 'market' },

  // Col 3 (1744 .. 2136): Kamenge East
  { x: 1756, y: 356, w: 175, h: 130, height: 30, roofColor: '#7C2D12', wallColor: '#F1E2C6', style: 'colonial' },
  { x: 1956, y: 356, w: 165, h: 130, height: 22, roofColor: '#0E7490', wallColor: '#E2E8F0', style: 'warehouse', label: 'Stadi Kamenge' },
  { x: 1756, y: 514, w: 112, h: 134, height: 18, roofColor: '#EA580C', wallColor: '#FEF3C7', style: 'market' },
  { x: 1890, y: 514, w: 112, h: 134, height: 18, roofColor: '#0F766E', wallColor: '#FDE68A', style: 'market' },
  { x: 2024, y: 514, w: 102, h: 134, height: 24, roofColor: '#B91C1C', wallColor: '#F3E5AB', style: 'colonial' },

  // Col 4 (2304 .. 2696): Rohero North Villas
  { x: 2320, y: 364, w: 160, h: 125, height: 26, roofColor: '#C2410C', wallColor: '#FAF3E7', style: 'villa', label: 'Villa Rohero' },
  { x: 2515, y: 364, w: 165, h: 125, height: 28, roofColor: '#9A3412', wallColor: '#F3ECE1', style: 'villa' },
  { x: 2320, y: 525, w: 165, h: 125, height: 26, roofColor: '#B45309', wallColor: '#FBF5E9', style: 'villa' },
  { x: 2520, y: 525, w: 160, h: 125, height: 32, roofColor: '#1E3A5F', wallColor: '#E2E8F0', style: 'modern', label: 'Kliniki Rohero' },

  // === ROW 2 (y: 844 .. 1156) ===
  // Col 1 (764 .. 1096): Centre-Ville West
  { x: 774, y: 856, w: 150, h: 124, height: 42, roofColor: '#334155', wallColor: '#CBD5E1', style: 'modern', label: 'Bujumbura Plaza', accent: '#EAB308' },
  { x: 944, y: 856, w: 140, h: 124, height: 36, roofColor: '#475569', wallColor: '#E2E8F0', style: 'colonial' },
  { x: 774, y: 1004, w: 310, h: 128, height: 38, roofColor: '#D6D3D1', wallColor: '#94A3B8', style: 'modern', label: 'Kituo cha Redio' },

  // Col 2 (1264 .. 1576): Benki ya Burundi (leave clear buffer around roundabout cx=1660, cy=1240, outerR=156)
  { x: 1272, y: 856, w: 185, h: 148, height: 50, roofColor: '#1E293B', wallColor: '#D4B886', style: 'bank', label: 'Benki Kuu', accent: '#EAB308' },
  { x: 1474, y: 856, w: 94, h: 148, height: 34, roofColor: '#64748B', wallColor: '#E2E8F0', style: 'modern' },
  { x: 1272, y: 1022, w: 168, h: 102, height: 30, roofColor: '#B45309', wallColor: '#EDE0C8', style: 'colonial', label: 'Posta Kuu' },

  // Col 3 (1744 .. 2136): Soko Kuu (Bwiza Market North)
  { x: 1766, y: 856, w: 112, h: 118, height: 18, roofColor: '#0F766E', wallColor: '#FDE68A', style: 'market', label: 'Soko Kuu' },
  { x: 1898, y: 856, w: 112, h: 118, height: 18, roofColor: '#EA580C', wallColor: '#FEF3C7', style: 'market' },
  { x: 2030, y: 856, w: 98, h: 118, height: 18, roofColor: '#2563EB', wallColor: '#E0F2FE', style: 'market' },
  { x: 1820, y: 1002, w: 138, h: 112, height: 22, roofColor: '#DC2626', wallColor: '#F5E6CA', style: 'market' },
  { x: 1982, y: 1002, w: 144, h: 112, height: 24, roofColor: '#CA8A04', wallColor: '#FEF9C3', style: 'market' },

  // Col 4 (2304 .. 2696): Rohero Central
  { x: 2320, y: 856, w: 170, h: 130, height: 34, roofColor: '#C2410C', wallColor: '#FAF3E7', style: 'villa' },
  { x: 2516, y: 856, w: 166, h: 130, height: 42, roofColor: '#334155', wallColor: '#E2E8F0', style: 'modern', label: 'Ofisi Kuu' },
  { x: 2320, y: 1012, w: 360, h: 122, height: 30, roofColor: '#9A3412', wallColor: '#F2E7D5', style: 'colonial', label: 'Chuo cha Rohero' },

  // === ROW 3 (y: 1324 .. 1636) ===
  // Col 1 (764 .. 1096): Centre-Ville South
  { x: 774, y: 1336, w: 148, h: 126, height: 36, roofColor: '#475569', wallColor: '#CBD5E1', style: 'modern', label: 'Soko la Nyama' },
  { x: 944, y: 1336, w: 140, h: 126, height: 28, roofColor: '#D97706', wallColor: '#F5E6CA', style: 'colonial' },
  { x: 774, y: 1488, w: 310, h: 122, height: 26, roofColor: '#1E3A5F', wallColor: '#CBD5E1', style: 'warehouse', label: 'Kituo cha Polisi' },

  // Col 2 (1264 .. 1576): Roundabout South-West (clear of cx=1660, cy=1240, outerR=156)
  { x: 1272, y: 1352, w: 174, h: 124, height: 38, roofColor: '#334155', wallColor: '#D4B886', style: 'modern', label: 'Hoteli Indépendance' },
  { x: 1272, y: 1500, w: 294, h: 118, height: 28, roofColor: '#64748B', wallColor: '#E2E8F0', style: 'colonial' },

  // Col 3 (1744 .. 2136): Bwiza Market South
  { x: 1815, y: 1356, w: 144, h: 114, height: 20, roofColor: '#16A34A', wallColor: '#FEF3C7', style: 'market' },
  { x: 1982, y: 1356, w: 144, h: 114, height: 20, roofColor: '#9333EA', wallColor: '#F3E8FF', style: 'market' },
  { x: 1764, y: 1496, w: 175, h: 120, height: 22, roofColor: '#B45309', wallColor: '#EDE0C8', style: 'market', label: 'Bwiza Plaza' },
  { x: 1962, y: 1496, w: 164, h: 120, height: 24, roofColor: '#0284C7', wallColor: '#E2E8F0', style: 'warehouse' },

  // Col 4 (2304 .. 2696): Rohero South
  { x: 2320, y: 1336, w: 166, h: 128, height: 28, roofColor: '#B91C1C', wallColor: '#FAF3E7', style: 'villa' },
  { x: 2516, y: 1336, w: 166, h: 128, height: 32, roofColor: '#C2410C', wallColor: '#F5E6CA', style: 'villa' },
  { x: 2320, y: 1490, w: 166, h: 126, height: 26, roofColor: '#0F766E', wallColor: '#E7E5E4', style: 'villa' },
  { x: 2516, y: 1490, w: 166, h: 126, height: 28, roofColor: '#9A3412', wallColor: '#FAF3E7', style: 'villa' },

  // === ROW 4 (y: 1804 .. 2076) ===
  // Col 1 (764 .. 1096): Port de Bujumbura Garage & Containers (Garage at x=845..977, y=1825..1921)
  { x: 772, y: 1952, w: 150, h: 98, height: 28, roofColor: '#334155', wallColor: '#64748B', style: 'warehouse', label: 'Ghala la Port' },
  { x: 942, y: 1952, w: 142, h: 42, height: 18, roofColor: '#DC2626', wallColor: '#991B1B', style: 'container' },
  { x: 942, y: 2006, w: 142, h: 42, height: 18, roofColor: '#1D4ED8', wallColor: '#1E3A8A', style: 'container' },

  // Col 2 (1264 .. 1576): Port Cargo Yard
  { x: 1272, y: 1812, w: 140, h: 44, height: 18, roofColor: '#D97706', wallColor: '#92400E', style: 'container' },
  { x: 1272, y: 1868, w: 140, h: 44, height: 18, roofColor: '#0F766E', wallColor: '#115E59', style: 'container' },
  { x: 1432, y: 1812, w: 136, h: 112, height: 28, roofColor: '#475569', wallColor: '#94A3B8', style: 'warehouse', label: 'Mizigo Port' },
  { x: 1272, y: 1940, w: 296, h: 110, height: 32, roofColor: '#334155', wallColor: '#64748B', style: 'warehouse', label: 'Bandari Kuu' },

  // Col 3 (1744 .. 2136): Cotebu Bus Depot & Garage (Garage bay at x=1850..1982, y=1825..1921)
  { x: 1756, y: 1952, w: 368, h: 98, height: 26, roofColor: '#B45309', wallColor: '#E5D3B3', style: 'warehouse', label: 'Gara ya Mabasi · Cotebu' },

  // Col 4 (2304 .. 2696): South Residential
  { x: 2320, y: 1818, w: 166, h: 116, height: 24, roofColor: '#C2410C', wallColor: '#FAF3E7', style: 'villa' },
  { x: 2516, y: 1818, w: 166, h: 116, height: 24, roofColor: '#0E7490', wallColor: '#E2E8F0', style: 'colonial' },
  { x: 2320, y: 1954, w: 362, h: 102, height: 26, roofColor: '#7C2D12', wallColor: '#F3ECE1', style: 'villa' },

  // === BEACH BARS (Plage Saga, on boardwalk edge x=550..605) ===
  { x: 538, y: 470, w: 66, h: 92, height: 14, roofColor: '#B45309', wallColor: '#D6C3A5', style: 'beachBar', label: 'Saga' },
  { x: 538, y: 980, w: 66, h: 96, height: 14, roofColor: '#0F766E', wallColor: '#E2D4BC', style: 'beachBar', label: 'Bora' },

  // === EAST HILLSIDE EDGE (x: 2860 .. 3110) ===
  { x: 2875, y: 365, w: 190, h: 120, height: 28, roofColor: '#B45309', wallColor: '#FAF3E7', style: 'villa' },
  { x: 2875, y: 865, w: 200, h: 135, height: 32, roofColor: '#9A3412', wallColor: '#F3ECE1', style: 'villa' },
  { x: 2875, y: 1355, w: 195, h: 130, height: 30, roofColor: '#DC2626', wallColor: '#FAF3E7', style: 'villa' },
  { x: 2875, y: 1835, w: 195, h: 120, height: 26, roofColor: '#0F766E', wallColor: '#E2E8F0', style: 'colonial' },

  // === GARAGE CANOPIES (behind bays, visual framing only, not blocking bay!) ===
  { x: 1850, y: 1806, w: 132, h: 20, height: 22, roofColor: '#EAB308', wallColor: '#1E293B', style: 'garage' },
  { x: 845, y: 1806, w: 132, h: 20, height: 22, roofColor: '#0284C7', wallColor: '#1E293B', style: 'garage' },
];

export const TREES: Tree[] = [];
export const UMBRELLAS: Umbrella[] = [];
export const BOATS: Boat[] = [
  { x: 250, y: 420, angle: -0.2, length: 58, color: '#F8FAFC', phase: 0.4 },
  { x: 310, y: 690, angle: 0.15, length: 44, color: '#EAB308', phase: 1.7 },
  { x: 220, y: 1120, angle: -0.1, length: 64, color: '#0284C7', phase: 2.9 },
  { x: 340, y: 1360, angle: 0.3, length: 48, color: '#DC2626', phase: 4.1 },
  { x: 180, y: 1840, angle: 0.05, length: 82, color: '#475569', phase: 5.2 },
  { x: 295, y: 2020, angle: -0.05, length: 52, color: '#0F766E', phase: 0.9 },
];

// Deterministic seed helper so tree layout is consistent every session
let seed = 4219;
function rand(): number {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

// Palm promenade along Corniche Tanganyika & Plage Saga
for (let y = 180; y < 2260; y += 135) {
  if (Math.abs(y - 515) > 70 && Math.abs(y - 1025) > 70 && Math.abs(y - 1240) > 80) {
    TREES.push({ x: 588 + (rand() - 0.5) * 14, y, r: 22 + rand() * 8, kind: 'palm', phase: rand() * Math.PI * 2 });
  }
}
for (let y = 260; y < 1600; y += 180) {
  TREES.push({ x: 472 + rand() * 34, y, r: 20 + rand() * 7, kind: 'palm', phase: rand() * Math.PI * 2 });
}

// Beach umbrellas on Saga Plage
const umbrellaColors = ['#EAB308', '#DC2626', '#0284C7', '#16A34A', '#F97316'];
for (let y = 320; y < 1460; y += 92) {
  if (Math.abs(y - 760) < 40 || Math.abs(y - 1240) < 45) continue;
  UMBRELLAS.push({
    x: 492 + (rand() - 0.5) * 26,
    y,
    r: 17,
    color: umbrellaColors[Math.floor(rand() * umbrellaColors.length)],
  });
}

// Roundabout trees (Place de l'Indépendance interior garden)
for (let i = 0; i < 6; i++) {
  const a = (i / 6) * Math.PI * 2;
  TREES.push({
    x: ROUNDABOUT.cx + Math.cos(a) * 44,
    y: ROUNDABOUT.cy + Math.sin(a) * 44,
    r: 16,
    kind: 'palm',
    phase: i * 1.1,
  });
}

// Rohero leafy hillside trees
for (let y = 160; y < 2280; y += 140) {
  TREES.push({ x: 3095 + rand() * 55, y: y + (rand() - 0.5) * 35, r: 24 + rand() * 12, kind: rand() > 0.4 ? 'acacia' : 'flamboyant', phase: rand() * 6 });
}
// North edge trees
for (let x = 700; x < 3060; x += 155) {
  TREES.push({ x, y: 120 + (rand() - 0.5) * 36, r: 24 + rand() * 10, kind: rand() > 0.35 ? 'palm' : 'flamboyant', phase: rand() * 6 });
}
// South edge trees
for (let x = 700; x < 3060; x += 190) {
  TREES.push({ x, y: 2295 + (rand() - 0.5) * 28, r: 22 + rand() * 8, kind: 'acacia', phase: rand() * 6 });
}

// Courtyard accent trees inside Rohero & Hotel blocks
const accentTrees: Array<[number, number, 'palm' | 'flamboyant' | 'acacia']> = [
  [2498, 420, 'flamboyant'],
  [2500, 585, 'palm'],
  [2495, 920, 'flamboyant'],
  [2495, 1400, 'palm'],
  [1092, 420, 'palm'],
  [1092, 580, 'palm'],
  [1245, 700, 'acacia'],
  [1728, 700, 'palm'],
  [2180, 700, 'flamboyant'],
  [1728, 1680, 'palm'],
];
accentTrees.forEach(([x, y, kind], i) => {
  TREES.push({ x, y, r: 19, kind, phase: i * 0.8 });
});

export function createInitialPickups(): PickupItem[] {
  const raw: Array<{ kind: PickupItem['kind']; x: number; y: number; value: number }> = [
    // Cash bundles
    { kind: 'cash', x: 1455, y: 1240, value: 2500 },
    { kind: 'cash', x: 525, y: 615, value: 3000 },
    { kind: 'cash', x: 525, y: 1125, value: 3000 },
    { kind: 'cash', x: 1940, y: 985, value: 4000 },
    { kind: 'cash', x: 1455, y: 502, value: 2500 },
    { kind: 'cash', x: 2500, y: 1000, value: 5000 },
    { kind: 'cash', x: 1085, y: 1875, value: 4500 },
    { kind: 'cash', x: 2500, y: 1475, value: 3500 },
    { kind: 'cash', x: 1940, y: 1478, value: 3500 },
    // Medkits (Afya)
    { kind: 'medkit', x: 745, y: 990, value: 45 },
    { kind: 'medkit', x: 1825, y: 760, value: 45 },
    { kind: 'medkit', x: 2498, y: 502, value: 45 },
    { kind: 'medkit', x: 1240, y: 1720, value: 45 },
    // Nitro fuel
    { kind: 'nitro', x: 680, y: 520, value: 60 },
    { kind: 'nitro', x: 1660, y: 520, value: 60 },
    { kind: 'nitro', x: 2780, y: 1000, value: 60 },
    { kind: 'nitro', x: 2220, y: 1480, value: 60 },
    { kind: 'nitro', x: 1180, y: 1960, value: 60 },
    // Police star clear token (hidden in alleys)
    { kind: 'starClear', x: 2010, y: 500, value: 1 },
    { kind: 'starClear', x: 520, y: 1420, value: 1 },
  ];
  return raw.map((p, idx) => ({
    id: idx + 1,
    kind: p.kind,
    x: p.x,
    y: p.y,
    value: p.value,
    respawnTimer: 0,
    phase: idx * 0.7,
  }));
}

export function getDistrictName(x: number, y: number): string {
  // Exact monument check
  const dRound = Math.hypot(x - ROUNDABOUT.cx, y - ROUNDABOUT.cy);
  if (dRound < ROUNDABOUT.outerR + 30) return "Place de l'Indépendance";
  if (x < WATER_EDGE_X) return 'Ziwa Tanganyika';
  for (const d of DISTRICTS) {
    if (x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h) {
      return d.name;
    }
  }
  return 'Bujumbura City';
}

export function isOnRoad(x: number, y: number): boolean {
  const half = ROAD_WIDTH / 2;
  for (const r of ROADS_H) {
    if (x >= r.start && x <= r.end && Math.abs(y - r.coord) <= half) return true;
  }
  for (const r of ROADS_V) {
    if (y >= r.start && y <= r.end && Math.abs(x - r.coord) <= half) return true;
  }
  const dist = Math.hypot(x - ROUNDABOUT.cx, y - ROUNDABOUT.cy);
  if (dist >= ROUNDABOUT.innerR && dist <= ROUNDABOUT.outerR) return true;
  return false;
}

export function getSurfaceType(x: number, y: number): 'water' | 'sand' | 'asphalt' | 'grass' {
  if (x < WATER_EDGE_X + Math.sin(y * 0.008) * 18) return 'water';
  if (isOnRoad(x, y)) return 'asphalt';
  if (x < 560 + Math.sin(y * 0.008) * 14 && y < 1650) return 'sand';
  return 'grass';
}

export function getNearestGarage(x: number, y: number, pad = 20): GarageZone | null {
  for (const g of GARAGES) {
    if (x >= g.x - pad && x <= g.x + g.w + pad && y >= g.y - pad && y <= g.y + g.h + pad) {
      return g;
    }
  }
  return null;
}

export function clampWorldX(x: number): number {
  return Math.max(WATER_EDGE_X + 20, Math.min(WORLD_WIDTH - 40, x));
}

export function clampWorldY(y: number): number {
  return Math.max(40, Math.min(WORLD_HEIGHT - 40, y));
}

export interface Pier {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const PIERS: Pier[] = [
  { x: 300, y: 742, w: 175, h: 36 },
  { x: 255, y: 1222, w: 220, h: 42 },
  { x: 215, y: 1700, w: 265, h: 64 },
];
