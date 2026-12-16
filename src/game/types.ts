export type GameMode =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'MISSION_COMPLETE'
  | 'BUSTED'
  | 'WASTED';

export type VehicleKind =
  | 'bajaj'
  | 'taxi'
  | 'pickup'
  | 'coupe'
  | 'van'
  | 'police';

export interface VehicleSpec {
  kind: VehicleKind;
  label: string;
  length: number;
  width: number;
  maxSpeed: number;
  reverseSpeed: number;
  accel: number;
  brake: number;
  turnRate: number;
  grip: number;
  driftGrip: number;
  maxHp: number;
  mass: number;
  colors: string[];
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  bajaj: {
    kind: 'bajaj',
    label: 'Bajaj Tuk-Tuk',
    length: 44,
    width: 24,
    maxSpeed: 285,
    reverseSpeed: 105,
    accel: 330,
    brake: 420,
    turnRate: 3.45,
    grip: 9.0,
    driftGrip: 3.2,
    maxHp: 90,
    mass: 0.75,
    colors: ['#EAB308', '#16A34A', '#F97316'],
  },
  taxi: {
    kind: 'taxi',
    label: 'Taxi Probox',
    length: 56,
    width: 27,
    maxSpeed: 335,
    reverseSpeed: 120,
    accel: 295,
    brake: 440,
    turnRate: 2.85,
    grip: 7.8,
    driftGrip: 2.6,
    maxHp: 130,
    mass: 1.1,
    colors: ['#F8FAFC'],
  },
  pickup: {
    kind: 'pickup',
    label: 'Hilux Pickup',
    length: 66,
    width: 31,
    maxSpeed: 325,
    reverseSpeed: 120,
    accel: 275,
    brake: 420,
    turnRate: 2.55,
    grip: 7.2,
    driftGrip: 2.4,
    maxHp: 190,
    mass: 1.65,
    colors: ['#C2410C', '#0F766E', '#1D4ED8', '#D6D3D1'],
  },
  coupe: {
    kind: 'coupe',
    label: 'GT Rohero',
    length: 60,
    width: 28,
    maxSpeed: 445,
    reverseSpeed: 145,
    accel: 420,
    brake: 520,
    turnRate: 3.1,
    grip: 8.4,
    driftGrip: 2.25,
    maxHp: 115,
    mass: 1.05,
    colors: ['#DC2626', '#F59E0B', '#2563EB', '#059669'],
  },
  van: {
    kind: 'van',
    label: 'Hiace Matatu',
    length: 68,
    width: 32,
    maxSpeed: 295,
    reverseSpeed: 110,
    accel: 235,
    brake: 390,
    turnRate: 2.35,
    grip: 6.8,
    driftGrip: 2.4,
    maxHp: 210,
    mass: 1.85,
    colors: ['#E2E8F0', '#FDE68A', '#BAE6FD'],
  },
  police: {
    kind: 'police',
    label: 'Gari la Polisi',
    length: 60,
    width: 28,
    maxSpeed: 390,
    reverseSpeed: 135,
    accel: 350,
    brake: 490,
    turnRate: 2.95,
    grip: 8.2,
    driftGrip: 2.5,
    maxHp: 165,
    mass: 1.35,
    colors: ['#1E3A5F'],
  },
};

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type BuildingStyle =
  | 'colonial'
  | 'modern'
  | 'villa'
  | 'market'
  | 'warehouse'
  | 'container'
  | 'beachBar'
  | 'bank'
  | 'garage';

export interface Building extends Rect {
  height: number;
  roofColor: string;
  wallColor: string;
  style: BuildingStyle;
  label?: string;
  accent?: string;
}

export interface Tree {
  x: number;
  y: number;
  r: number;
  kind: 'palm' | 'acacia' | 'flamboyant';
  phase: number;
}

export interface Umbrella {
  x: number;
  y: number;
  r: number;
  color: string;
}

export interface Boat {
  x: number;
  y: number;
  angle: number;
  length: number;
  color: string;
  phase: number;
}

export interface GarageZone {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  cost: number;
}

export interface RoadSegment {
  orientation: 'h' | 'v';
  coord: number; // center y for horizontal, center x for vertical
  start: number;
  end: number;
  width: number;
  name: string;
}

export interface Roundabout {
  cx: number;
  cy: number;
  innerR: number;
  outerR: number;
  name: string;
}

export interface DistrictZone {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PickupItem {
  id: number;
  kind: 'cash' | 'medkit' | 'nitro' | 'starClear';
  x: number;
  y: number;
  value: number;
  respawnTimer: number;
  phase: number;
}

export interface MissionStep {
  type: 'pickup_vehicle' | 'go_to' | 'collect';
  x: number;
  y: number;
  radius: number;
  label: string;
  requiredKind?: VehicleKind;
  spawnVehicle?: {
    kind: VehicleKind;
    x: number;
    y: number;
    angle: number;
    color: string;
  };
  triggerWanted?: number;
  requireWantedZero?: boolean;
  hint?: string;
}

export interface MissionDef {
  id: number;
  title: string;
  subtitle: string;
  reward: number;
  timeLimit: number; // seconds, 0 = none
  steps: MissionStep[];
  briefing: string;
}

export interface Vehicle {
  id: number;
  kind: VehicleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  steer: number;
  color: string;
  hp: number;
  maxHp: number;
  isPlayer: boolean;
  isMissionSpawn: boolean;
  aiRole: 'parked' | 'traffic' | 'police';
  laneDir: number; // 0/1/2/3 cardinal
  roadIndex: number;
  aiTimer: number;
  sirenPhase: number;
  hornCooldown: number;
  burnTimer: number;
  stuckTimer: number;
  wrecked: boolean;
}

export interface Pedestrian {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  shirt: string;
  skin: string;
  pants: string;
  speed: number;
  walkPhase: number;
  fleeTimer: number;
  knockTimer: number;
  hp: number;
  turnTimer: number;
  isVip?: boolean;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  maxHp: number;
  nitro: number; // 0..100
  inVehicleId: number | null;
  walkPhase: number;
  punchTimer: number;
  punchCooldown: number;
  invulnTimer: number;
  stamina: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  grow: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'smoke' | 'spark' | 'dust' | 'flame' | 'confetti' | 'ring';
}

export interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
  width: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface SaveData {
  cash: number;
  bestCash: number;
  completedMissionIds: number[];
  nextMissionIndex: number;
  missionsCompletedCount: number;
  muted: boolean;
}

export interface HudSnapshot {
  mode: GameMode;
  cash: number;
  bestCash: number;
  hp: number;
  maxHp: number;
  wanted: number; // 0..5
  wantedCooldownRatio: number; // 0..1 when escaping
  wantedEscaping: boolean;
  bustProgress: number; // 0..1
  district: string;
  inVehicle: boolean;
  vehicleLabel: string;
  vehicleHp: number;
  vehicleMaxHp: number;
  speedKmh: number;
  nitro: number;
  nearVehicleLabel: string | null;
  nearGarageCost: number | null;
  canAffordGarage: boolean;
  missionActive: boolean;
  missionId: number;
  missionTitle: string;
  missionStepLabel: string;
  missionStepIndex: number;
  missionStepTotal: number;
  missionTimeLeft: number; // seconds, -1 if no limit
  missionDistance: number;
  missionReward: number;
  completedMissionIds: number[];
  totalMissions: number;
  lastMissionReward: number;
  lastMissionTitle: string;
  lastMissionTimeBonus: number;
  toastText: string | null;
  toastTone: 'gold' | 'emerald' | 'red' | 'slate';
  muted: boolean;
  hasSave: boolean;
  nextMissionTitle: string;
  freeRoamMode: boolean;
  endReason: string;
  policeActiveCount: number;
  dayPhaseLabel: string;
}

export interface TouchInput {
  moveX: number; // -1..1
  moveY: number; // -1..1
  gas: boolean;
  brake: boolean;
  drift: boolean;
  nitro: boolean;
  action: boolean;
  enterExit: boolean;
  horn: boolean;
}

export const WORLD_WIDTH = 3200;
export const WORLD_HEIGHT = 2400;
export const WATER_EDGE_X = 430;
export const BEACH_EDGE_X = 560;
export const STORAGE_KEY = 'bujumbura_city_save_v1';
