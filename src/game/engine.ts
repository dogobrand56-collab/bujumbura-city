import { SoundEngine } from './audio';
import {
  ALL_ROADS,
  BOATS,
  BUILDINGS,
  createInitialPickups,
  GARAGES,
  getDistrictName,
  getNearestGarage,
  getSurfaceType,
  PIERS,
  ROAD_WIDTH,
  ROADS_H,
  ROADS_V,
  ROUNDABOUT,
  TREES,
  UMBRELLAS,
} from './mapData';
import { MISSIONS } from './missions';
import {
  BEACH_EDGE_X,
  Building,
  FloatingText,
  GameMode,
  HudSnapshot,
  MissionDef,
  Particle,
  Pedestrian,
  PickupItem,
  Player,
  SaveData,
  SkidMark,
  STORAGE_KEY,
  TouchInput,
  VEHICLE_SPECS,
  Vehicle,
  VehicleKind,
  WATER_EDGE_X,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function resolveCircleRect(
  cx: number,
  cy: number,
  r: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): { hit: boolean; nx: number; ny: number; overlap: number } {
  const closestX = clamp(cx, rx, rx + rw);
  const closestY = clamp(cy, ry, ry + rh);
  const dx = cx - closestX;
  const dy = cy - closestY;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return { hit: false, nx: 0, ny: 0, overlap: 0 };
  if (d2 > 0.0001) {
    const d = Math.sqrt(d2);
    return { hit: true, nx: dx / d, ny: dy / d, overlap: r - d };
  }
  // Center inside rect — push out shortest axis
  const left = cx - rx;
  const right = rx + rw - cx;
  const top = cy - ry;
  const bottom = ry + rh - cy;
  const minPen = Math.min(left, right, top, bottom);
  if (minPen === left) return { hit: true, nx: -1, ny: 0, overlap: r + left };
  if (minPen === right) return { hit: true, nx: 1, ny: 0, overlap: r + right };
  if (minPen === top) return { hit: true, nx: 0, ny: -1, overlap: r + top };
  return { hit: true, nx: 0, ny: 1, overlap: r + bottom };
}

const DEFAULT_SAVE: SaveData = {
  cash: 12000,
  bestCash: 12000,
  completedMissionIds: [],
  nextMissionIndex: 0,
  missionsCompletedCount: 0,
  muted: false,
};

export class BujumburaEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private minimapCtx: CanvasRenderingContext2D | null = null;
  private onHud: (snap: HudSnapshot) => void;
  private sound = new SoundEngine();

  private rafId: number | null = null;
  private lastTime = 0;
  private simTime = 0;
  private dayTime = 0.28; // start in crisp sunlit Bujumbura morning-noon
  private hudTimer = 0;

  private mode: GameMode = 'TITLE_MENU';
  private save: SaveData = { ...DEFAULT_SAVE };
  private hasExistingSave = false;

  private camX = ROUNDABOUT.cx;
  private camY = ROUNDABOUT.cy;
  private camZoom = 1.0;
  private shake = 0;

  private nextId = 1;
  private player!: Player;
  private vehicles: Vehicle[] = [];
  private peds: Pedestrian[] = [];
  private pickups: PickupItem[] = [];
  private particles: Particle[] = [];
  private skids: SkidMark[] = [];
  private floats: FloatingText[] = [];

  private cash = 12000;
  private wanted = 0; // 0..5
  private wantedHeat = 0; // continuous suspicion buildup
  private wantedCooldown = 0; // seconds until star drops when unseen
  private wantedMaxCooldown = 11;
  private wantedEscaping = false;
  private bustProgress = 0;
  private policeSpawnTimer = 0;

  private activeMission: MissionDef | null = null;
  private missionStepIndex = 0;
  private missionTimeLeft = -1;
  private freeRoamMode = false;
  private lastMissionReward = 0;
  private lastMissionTitle = '';
  private lastMissionTimeBonus = 0;
  private endReason = '';
  private garageCooldown = 0;

  private toastText: string | null = null;
  private toastTone: HudSnapshot['toastTone'] = 'gold';
  private toastTimer = 0;

  private keys = new Set<string>();
  private touch: TouchInput = {
    moveX: 0,
    moveY: 0,
    gas: false,
    brake: false,
    drift: false,
    nitro: false,
    action: false,
    enterExit: false,
    horn: false,
  };
  private touchEnterQueued = false;
  private touchActionQueued = false;
  private touchHornQueued = false;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundResize: () => void;
  private boundMouseDown: (e: MouseEvent) => void;

  private viewW = 1280;
  private viewH = 720;

  constructor(canvas: HTMLCanvasElement, onHud: (snap: HudSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unsupported');
    this.ctx = ctx;
    this.onHud = onHud;

    this.loadSave();
    this.sound.setMuted(this.save.muted);
    this.resetWorldEntities(true);

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundResize = this.handleResize.bind(this);
    this.boundMouseDown = this.handleMouseDown.bind(this);

    window.addEventListener('keydown', this.boundKeyDown, { passive: false });
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('resize', this.boundResize);
    this.canvas.addEventListener('mousedown', this.boundMouseDown);

    this.handleResize();
    this.emitHud();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
    this.minimapCtx = canvas ? canvas.getContext('2d') : null;
  }

  public destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('resize', this.boundResize);
    this.canvas.removeEventListener('mousedown', this.boundMouseDown);
    this.sound.updateContinuous(0, false, null, 0, false, 9999, 0, false);
  }

  public setTouchInput(patch: Partial<TouchInput>): void {
    if (patch.enterExit) this.touchEnterQueued = true;
    if (patch.action) this.touchActionQueued = true;
    if (patch.horn) this.touchHornQueued = true;
    this.touch = { ...this.touch, ...patch, enterExit: false, action: false, horn: false };
  }

  public toggleMute(): void {
    this.sound.unlock();
    const next = !this.sound.isMuted();
    this.sound.setMuted(next);
    this.save.muted = next;
    this.persistSave();
    this.emitHud();
  }

  public startNewGame(): void {
    this.sound.unlock();
    this.cash = 12000;
    this.save.cash = 12000;
    this.save.nextMissionIndex = 0;
    this.freeRoamMode = false;
    this.resetWorldEntities(false);
    this.startMission(0);
    this.mode = 'PLAYING';
    this.emitHud();
  }

  public continueGame(): void {
    this.sound.unlock();
    this.cash = Math.max(5000, this.save.cash);
    this.resetWorldEntities(false);
    const nextIdx = this.save.nextMissionIndex;
    if (nextIdx < MISSIONS.length) {
      this.freeRoamMode = false;
      this.startMission(nextIdx);
    } else {
      this.freeRoamMode = true;
      this.activeMission = null;
      this.showToast('Karibu tena Bujumbura! Endesha huru au chagua misheni.', 'emerald');
    }
    this.mode = 'PLAYING';
    this.emitHud();
  }

  public startFreeRoam(): void {
    this.sound.unlock();
    this.freeRoamMode = true;
    this.activeMission = null;
    this.missionTimeLeft = -1;
    if (this.mode === 'TITLE_MENU') {
      this.cash = Math.max(12000, this.save.cash);
      this.resetWorldEntities(false);
    }
    this.mode = 'PLAYING';
    this.showToast('Huru Mtaani! Tembea, panda gari au tafuta Gara.', 'emerald');
    this.emitHud();
  }

  public togglePause(): void {
    if (this.mode === 'PLAYING') {
      this.mode = 'PAUSED';
      this.emitHud();
    } else if (this.mode === 'PAUSED') {
      this.mode = 'PLAYING';
      this.lastTime = performance.now();
      this.emitHud();
    }
  }

  public respawnAfterFail(): void {
    this.sound.unlock();
    const keepCash = Math.max(0, this.cash - Math.min(3000, Math.floor(this.cash * 0.15)));
    this.cash = keepCash;
    this.save.cash = keepCash;
    this.persistSave();
    const missionToRetry = this.activeMission ? MISSIONS.findIndex((m) => m.id === this.activeMission?.id) : -1;
    this.resetWorldEntities(false);
    if (missionToRetry >= 0 && !this.freeRoamMode) {
      this.startMission(missionToRetry);
    }
    this.mode = 'PLAYING';
    this.showToast('Umerudi mtaani! Endelea na safari.', 'slate');
    this.emitHud();
  }

  public launchNextMission(): void {
    this.sound.unlock();
    const idx = this.save.nextMissionIndex;
    this.wanted = 0;
    this.wantedHeat = 0;
    this.bustProgress = 0;
    this.player.hp = this.player.maxHp;
    if (idx < MISSIONS.length) {
      this.freeRoamMode = false;
      this.startMission(idx);
    } else {
      this.freeRoamMode = true;
      this.activeMission = null;
      this.showToast('Umekamilisha misheni zote! Furahia Bujumbura City.', 'gold');
    }
    this.mode = 'PLAYING';
    this.emitHud();
  }

  public replayMissionByIndex(idx: number): void {
    this.sound.unlock();
    if (idx < 0 || idx >= MISSIONS.length) return;
    this.freeRoamMode = false;
    this.wanted = 0;
    this.wantedHeat = 0;
    this.bustProgress = 0;
    this.player.hp = this.player.maxHp;
    this.startMission(idx);
    this.mode = 'PLAYING';
    this.emitHud();
  }

  public returnToTitle(): void {
    this.mode = 'TITLE_MENU';
    this.emitHud();
  }

  public triggerGarageSpray(): void {
    const garage = getNearestGarage(this.player.x, this.player.y, 40);
    if (!garage) return;
    this.applyGarageService(garage.cost);
  }

  private loadSave(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SaveData>;
        this.save = {
          cash: typeof parsed.cash === 'number' ? parsed.cash : DEFAULT_SAVE.cash,
          bestCash: typeof parsed.bestCash === 'number' ? parsed.bestCash : DEFAULT_SAVE.bestCash,
          completedMissionIds: Array.isArray(parsed.completedMissionIds) ? parsed.completedMissionIds : [],
          nextMissionIndex: typeof parsed.nextMissionIndex === 'number' ? parsed.nextMissionIndex : 0,
          missionsCompletedCount: typeof parsed.missionsCompletedCount === 'number' ? parsed.missionsCompletedCount : 0,
          muted: Boolean(parsed.muted),
        };
        this.hasExistingSave = true;
      }
    } catch {
      this.save = { ...DEFAULT_SAVE };
    }
  }

  private persistSave(): void {
    try {
      if (this.cash > this.save.bestCash) this.save.bestCash = this.cash;
      this.save.cash = this.cash;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.save));
      this.hasExistingSave = true;
    } catch {
      // Ignore storage quota issues
    }
  }

  private handleResize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.viewW = w;
    this.viewH = h;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
    ) {
      e.preventDefault();
    }
    this.sound.unlock();

    if (code === 'Escape' || code === 'KeyP') {
      if (this.mode === 'PLAYING' || this.mode === 'PAUSED') {
        this.togglePause();
        return;
      }
    }
    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (this.mode === 'PLAYING') {
      if ((code === 'KeyE' || code === 'Enter') && !this.keys.has(code)) {
        this.tryEnterExitVehicle();
      }
      if (code === 'KeyH' && !this.keys.has(code)) {
        this.tryHorn();
      }
      if (code === 'KeyF' && !this.keys.has(code)) {
        this.tryPlayerAction();
      }
      if (code === 'KeyR' && !this.keys.has(code)) {
        this.triggerGarageSpray();
      }
    } else if (this.mode === 'MISSION_COMPLETE' && code === 'Enter') {
      this.launchNextMission();
    } else if ((this.mode === 'WASTED' || this.mode === 'BUSTED') && code === 'Enter') {
      this.respawnAfterFail();
    }
    this.keys.add(code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseDown(e: MouseEvent): void {
    if (e.button !== 0) return;
    this.sound.unlock();
    if (this.mode === 'PLAYING') {
      if (this.player.inVehicleId === null) {
        this.tryPlayerAction();
      } else {
        this.tryHorn();
      }
    }
  }

  private resetWorldEntities(isTitlePreview: boolean): void {
    this.vehicles = [];
    this.peds = [];
    this.particles = [];
    this.skids = [];
    this.floats = [];
    this.pickups = createInitialPickups();
    this.wanted = 0;
    this.wantedHeat = 0;
    this.wantedCooldown = 0;
    this.wantedEscaping = false;
    this.bustProgress = 0;
    this.policeSpawnTimer = 2.0;
    this.garageCooldown = 0;

    this.player = {
      x: 1125,
      y: 1210,
      vx: 0,
      vy: 0,
      angle: 0,
      hp: 100,
      maxHp: 100,
      nitro: 100,
      inVehicleId: null,
      walkPhase: 0,
      punchTimer: 0,
      punchCooldown: 0,
      invulnTimer: 0,
      stamina: 100,
    };

    if (!isTitlePreview) {
      this.camX = this.player.x;
      this.camY = this.player.y;
    }

    // Parked hero vehicles around Bujumbura so the city immediately pops
    this.spawnVehicle('taxi', 1180, 1272, 0, '#F8FAFC', 'parked');
    this.spawnVehicle('bajaj', 1245, 1188, 0.2, '#EAB308', 'parked');
    this.spawnVehicle('coupe', 2748, 860, Math.PI / 2, '#DC2626', 'parked');
    this.spawnVehicle('coupe', 636, 980, -Math.PI / 2, '#F59E0B', 'parked');
    this.spawnVehicle('pickup', 1140, 2115, 0, '#1D4ED8', 'parked');
    this.spawnVehicle('bajaj', 1710, 795, Math.PI, '#16A34A', 'parked');
    this.spawnVehicle('van', 1916, 1775, 0, '#E2E8F0', 'parked');
    this.spawnVehicle('taxi', 642, 620, Math.PI / 2, '#F8FAFC', 'parked');
    this.spawnVehicle('pickup', 2380, 1295, Math.PI, '#C2410C', 'parked');

    // Autonomous Bujumbura street traffic
    const trafficKinds: VehicleKind[] = ['taxi', 'bajaj', 'taxi', 'pickup', 'van', 'bajaj', 'coupe'];
    for (let i = 0; i < 18; i++) {
      const horiz = i % 2 === 0;
      const kind = trafficKinds[i % trafficKinds.length];
      const spec = VEHICLE_SPECS[kind];
      const color = spec.colors[i % spec.colors.length];
      if (horiz) {
        const roadIdx = i % ROADS_H.length;
        const r = ROADS_H[roadIdx];
        const dir = i % 4 === 0 ? 1 : -1;
        let x = 760 + ((i * 297) % 2150);
        // keep clear of roundabout center
        if (Math.hypot(x - ROUNDABOUT.cx, r.coord - ROUNDABOUT.cy) < ROUNDABOUT.outerR + 40) {
          x += 340;
        }
        const y = r.coord + dir * 24;
        this.spawnVehicle(kind, x, y, dir > 0 ? 0 : Math.PI, color, 'traffic', roadIdx, dir > 0 ? 0 : 2);
      } else {
        const roadIdx = i % ROADS_V.length;
        const r = ROADS_V[roadIdx];
        const dir = i % 4 === 1 ? 1 : -1;
        let y = 340 + ((i * 263) % 1720);
        if (Math.hypot(r.coord - ROUNDABOUT.cx, y - ROUNDABOUT.cy) < ROUNDABOUT.outerR + 40) {
          y += 320;
        }
        const x = r.coord + dir * 24;
        this.spawnVehicle(kind, x, y, dir > 0 ? Math.PI / 2 : -Math.PI / 2, color, 'traffic', roadIdx, dir > 0 ? 1 : 3);
      }
    }

    // 2 ambient patrolling police cars
    this.spawnVehicle('police', 1020, 1744, 0, '#1E3A5F', 'police', 3, 0);
    this.spawnVehicle('police', 1684, 520, Math.PI / 2, '#1E3A5F', 'police', 2, 1);

    // Pedestrians with lively East African color palettes
    const shirts = ['#EAB308', '#DC2626', '#0284C7', '#16A34A', '#F97316', '#9333EA', '#F8FAFC', '#0F766E'];
    const pants = ['#1E293B', '#334155', '#451A03', '#1E3A8A', '#374151'];
    const skins = ['#6B4226', '#5A341C', '#7C4D2D', '#4A2914', '#855736'];
    for (let i = 0; i < 42; i++) {
      let px = 500;
      let py = 500;
      for (let attempt = 0; attempt < 20; attempt++) {
        if (i < 9) {
          // Beachgoers at Plage Saga!
          px = 470 + Math.random() * 85;
          py = 310 + Math.random() * 1160;
        } else {
          // Sidewalk strollers along avenues
          if (Math.random() > 0.5) {
            const r = ROADS_H[Math.floor(Math.random() * ROADS_H.length)];
            px = 660 + Math.random() * 2300;
            py = r.coord + (Math.random() > 0.5 ? 1 : -1) * (ROAD_WIDTH / 2 + 16);
          } else {
            const r = ROADS_V[Math.floor(Math.random() * ROADS_V.length)];
            px = r.coord + (Math.random() > 0.5 ? 1 : -1) * (ROAD_WIDTH / 2 + 16);
            py = 260 + Math.random() * 1900;
          }
        }
        if (!this.isInsideBuilding(px, py, 10) && Math.hypot(px - ROUNDABOUT.cx, py - ROUNDABOUT.cy) > ROUNDABOUT.innerR + 12) {
          break;
        }
      }
      this.peds.push({
        id: this.nextId++,
        x: px,
        y: py,
        vx: 0,
        vy: 0,
        angle: Math.random() * Math.PI * 2,
        shirt: shirts[i % shirts.length],
        skin: skins[i % skins.length],
        pants: pants[i % pants.length],
        speed: 38 + Math.random() * 28,
        walkPhase: Math.random() * Math.PI * 2,
        fleeTimer: 0,
        knockTimer: 0,
        hp: 50,
        turnTimer: 1 + Math.random() * 4,
      });
    }
  }

  private spawnVehicle(
    kind: VehicleKind,
    x: number,
    y: number,
    angle: number,
    color: string,
    aiRole: Vehicle['aiRole'],
    roadIndex = 0,
    laneDir = 0,
    isMissionSpawn = false
  ): Vehicle {
    const spec = VEHICLE_SPECS[kind];
    const v: Vehicle = {
      id: this.nextId++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      angle,
      speed: 0,
      steer: 0,
      color,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      isPlayer: false,
      isMissionSpawn,
      aiRole,
      laneDir,
      roadIndex,
      aiTimer: Math.random() * 3,
      sirenPhase: Math.random() * Math.PI * 2,
      hornCooldown: 0,
      burnTimer: 0,
      stuckTimer: 0,
      wrecked: false,
    };
    this.vehicles.push(v);
    return v;
  }

  private startMission(idx: number): void {
    const def = MISSIONS[idx];
    if (!def) return;
    this.activeMission = def;
    this.missionStepIndex = 0;
    this.missionTimeLeft = def.timeLimit > 0 ? def.timeLimit : -1;
    // Remove old mission vehicles
    this.vehicles = this.vehicles.filter((v) => !v.isMissionSpawn || v.isPlayer);
    this.prepareMissionStep(def.steps[0]);
    this.showToast(`Misheni ${def.id}: ${def.title}`, 'gold');
  }

  private prepareMissionStep(step: MissionDef['steps'][number]): void {
    if (step.spawnVehicle) {
      const sv = step.spawnVehicle;
      // Avoid stacking directly on top of player
      let sx = sv.x;
      let sy = sv.y;
      if (Math.hypot(this.player.x - sx, this.player.y - sy) < 40) {
        sx += 55;
      }
      // Remove any non-player car right on spawn spot
      this.vehicles = this.vehicles.filter(
        (v) => v.isPlayer || Math.hypot(v.x - sx, v.y - sy) > 48
      );
      this.spawnVehicle(sv.kind, sx, sy, sv.angle, sv.color, 'parked', 0, 0, true);
    }
  }

  private isInsideBuilding(x: number, y: number, pad: number): boolean {
    for (const b of BUILDINGS) {
      if (b.style === 'garage') continue;
      if (x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad) {
        return true;
      }
    }
    return false;
  }

  private showToast(text: string, tone: HudSnapshot['toastTone'] = 'gold'): void {
    this.toastText = text;
    this.toastTone = tone;
    this.toastTimer = 3.6;
  }

  private addFloat(x: number, y: number, text: string, color: string): void {
    this.floats.push({ x, y, text, color, life: 1.25, maxLife: 1.25 });
  }

  private addWantedHeat(amount: number, minStars = 0): void {
    this.wantedHeat = Math.min(5, this.wantedHeat + amount);
    const derived = Math.min(5, Math.floor(this.wantedHeat + 0.01));
    const next = Math.max(this.wanted, minStars, derived);
    if (next > this.wanted) {
      this.wanted = next;
      this.wantedHeat = Math.max(this.wantedHeat, next);
      this.wantedCooldown = this.wantedMaxCooldown;
      this.wantedEscaping = false;
      this.showToast(`Unatafutwa na Polisi! Nyota ${this.wanted}`, 'red');
    } else if (this.wanted > 0 && amount > 0.25) {
      this.wantedCooldown = this.wantedMaxCooldown;
      this.wantedEscaping = false;
    }
  }

  private getPlayerVehicle(): Vehicle | null {
    if (this.player.inVehicleId === null) return null;
    return this.vehicles.find((v) => v.id === this.player.inVehicleId) || null;
  }

  private findClosestVehicle(maxDist: number): Vehicle | null {
    let best: Vehicle | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      if (v.wrecked) continue;
      const d = Math.hypot(v.x - this.player.x, v.y - this.player.y);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  private tryEnterExitVehicle(): void {
    const cur = this.getPlayerVehicle();
    if (cur) {
      // Exit vehicle to left side if clear, else right
      const sideAngle = cur.angle - Math.PI / 2;
      let ex = cur.x + Math.cos(sideAngle) * 34;
      let ey = cur.y + Math.sin(sideAngle) * 34;
      if (this.isInsideBuilding(ex, ey, 14) || ex < WATER_EDGE_X + 20) {
        ex = cur.x - Math.cos(sideAngle) * 34;
        ey = cur.y - Math.sin(sideAngle) * 34;
      }
      cur.isPlayer = false;
      cur.aiRole = 'parked';
      this.player.inVehicleId = null;
      this.player.x = clamp(ex, WATER_EDGE_X + 20, WORLD_WIDTH - 40);
      this.player.y = clamp(ey, 40, WORLD_HEIGHT - 40);
      this.player.vx = cur.vx * 0.3;
      this.player.vy = cur.vy * 0.3;
      this.player.angle = cur.angle;
      this.sound.playDoor();
      return;
    }

    const near = this.findClosestVehicle(78);
    if (!near) return;
    const wasTrafficOrPolice = near.aiRole === 'traffic' || near.aiRole === 'police';
    const wasPolice = near.kind === 'police';
    near.isPlayer = true;
    near.aiRole = 'parked';
    this.player.inVehicleId = near.id;
    this.player.x = near.x;
    this.player.y = near.y;
    this.sound.playDoor();

    const spec = VEHICLE_SPECS[near.kind];
    this.addFloat(near.x, near.y - 26, spec.label, '#F8FAFC');

    if (wasPolice) {
      this.addWantedHeat(2.0, 2);
      this.showToast('Umeiba gari la Polisi!', 'red');
    } else if (wasTrafficOrPolice) {
      // Check if police nearby saw it
      const policeSees = this.vehicles.some(
        (v) => v.aiRole === 'police' && Math.hypot(v.x - near.x, v.y - near.y) < 420
      );
      if (policeSees) {
        this.addWantedHeat(1.1, 1);
      }
    }
  }

  private tryHorn(): void {
    const v = this.getPlayerVehicle();
    if (!v || v.hornCooldown > 0) return;
    v.hornCooldown = 0.55;
    this.sound.playHorn(v.kind);
    this.particles.push({
      x: v.x,
      y: v.y,
      vx: 0,
      vy: 0,
      size: 26,
      grow: 180,
      alpha: 0.45,
      life: 0.32,
      maxLife: 0.32,
      color: '#FDE047',
      kind: 'ring',
    });
    // Nearby peds step back and cars slightly yield
    for (const p of this.peds) {
      if (Math.hypot(p.x - v.x, p.y - v.y) < 160) {
        p.fleeTimer = 2.2;
      }
    }
  }

  private tryPlayerAction(): void {
    if (this.player.inVehicleId !== null || this.player.punchCooldown > 0) return;
    this.player.punchTimer = 0.22;
    this.player.punchCooldown = 0.34;
    this.sound.playPunch();
    const reachX = this.player.x + Math.cos(this.player.angle) * 26;
    const reachY = this.player.y + Math.sin(this.player.angle) * 26;
    for (const p of this.peds) {
      if (Math.hypot(p.x - reachX, p.y - reachY) < 30 && p.knockTimer <= 0) {
        p.knockTimer = 0.65;
        p.fleeTimer = 6.0;
        p.vx = Math.cos(this.player.angle) * 190;
        p.vy = Math.sin(this.player.angle) * 190;
        p.hp -= 25;
        this.spawnBurst(p.x, p.y, '#FDE047', 6, 95);
        this.addWantedHeat(0.65, 1);
        if (p.hp <= 0) {
          this.cash += 500;
          this.addFloat(p.x, p.y - 14, '+500 BIF', '#FACC15');
          p.hp = 50;
          p.x = 680 + Math.random() * 2000;
          p.y = 260 + Math.random() * 1800;
        }
        break;
      }
    }
  }

  private applyGarageService(cost: number): void {
    const v = this.getPlayerVehicle();
    if (this.garageCooldown > 0) return;
    if (this.cash < cost) {
      this.showToast(`Huna fedha! Unahitaji ${cost.toLocaleString()} BIF`, 'red');
      this.garageCooldown = 1.5;
      return;
    }
    this.cash -= cost;
    this.persistSave();
    this.wanted = 0;
    this.wantedHeat = 0;
    this.wantedCooldown = 0;
    this.wantedEscaping = false;
    this.bustProgress = 0;
    this.player.hp = this.player.maxHp;
    this.player.nitro = 100;
    if (v) {
      const palette = ['#0EA5E9', '#EAB308', '#16A34A', '#DC2626', '#F97316', '#F8FAFC', '#0F766E'];
      const filtered = palette.filter((c) => c !== v.color);
      v.color = filtered[Math.floor(Math.random() * filtered.length)];
      v.hp = v.maxHp;
      v.burnTimer = 0;
      this.spawnBurst(v.x, v.y, v.color, 20, 140);
      this.addFloat(v.x, v.y - 32, 'RANGI MPYA · SAFI!', '#34D399');
    } else {
      this.addFloat(this.player.x, this.player.y - 26, 'MASHITAKA YAMEFUTWA!', '#34D399');
    }
    this.sound.playPickup('starClear');
    this.showToast('Gari limerekebishwa! Nyota za polisi zimefutwa.', 'emerald');
    this.garageCooldown = 2.5;
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 3 + Math.random() * 4,
        grow: 6,
        alpha: 0.9,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        color,
        kind: 'spark',
      });
    }
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    this.simTime += dt;
    if (this.mode === 'PLAYING') {
      this.dayTime = (this.dayTime + dt * 0.0032) % 1;
      this.updateGame(dt);
    } else if (this.mode === 'TITLE_MENU') {
      // Lively animated Bujumbura panorama behind the title screen!
      this.updateTrafficAndPeds(dt, true);
      const t = this.simTime * 0.09;
      this.camX = 1420 + Math.cos(t) * 520;
      this.camY = 1120 + Math.sin(t * 0.7) * 340;
      this.camZoom = 0.92;
      this.sound.updateContinuous(dt, false, null, 0, false, 9999, 0, false);
    } else {
      this.sound.updateContinuous(dt, false, null, 0, false, 9999, 0, false);
    }

    this.render();
    this.renderMinimap();

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.emitHud();
    }
  };

  private updateGame(dt: number): void {
    if (this.touchEnterQueued) {
      this.touchEnterQueued = false;
      this.tryEnterExitVehicle();
    }
    if (this.touchActionQueued) {
      this.touchActionQueued = false;
      this.tryPlayerAction();
    }
    if (this.touchHornQueued) {
      this.touchHornQueued = false;
      this.tryHorn();
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastText = null;
    }
    if (this.garageCooldown > 0) this.garageCooldown -= dt;
    if (this.player.invulnTimer > 0) this.player.invulnTimer -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);

    // Update player on foot or in vehicle
    const pv = this.getPlayerVehicle();
    let drifting = false;
    if (pv) {
      drifting = this.updatePlayerVehicle(pv, dt);
      this.player.x = pv.x;
      this.player.y = pv.y;
      this.player.angle = pv.angle;
      // Passive slow nitro recharge while moving cleanly
      if (!this.isNitroPressed() && Math.abs(pv.speed) > 90) {
        this.player.nitro = Math.min(100, this.player.nitro + dt * 4.5);
      }
    } else {
      this.updatePlayerOnFoot(dt);
      this.player.nitro = Math.min(100, this.player.nitro + dt * 10);
    }

    // Update AI vehicles & pedestrians
    this.updateTrafficAndPeds(dt, false);

    // Vehicle-to-vehicle collisions
    this.resolveVehicleCollisions(dt);

    // Pickups & Garages
    this.updatePickups(dt);
    const garage = getNearestGarage(this.player.x, this.player.y, 18);
    if (garage && pv && Math.abs(pv.speed) < 95 && (this.wanted > 0 || pv.hp < pv.maxHp * 0.9 || this.player.hp < this.player.maxHp)) {
      if (this.garageCooldown <= 0 && this.cash >= garage.cost) {
        this.applyGarageService(garage.cost);
      }
    }

    // Wanted level & police spawning / bust logic
    const nearestPoliceDist = this.updateWantedAndPolice(dt);

    // Mission progression
    this.updateMission(dt);

    // Particles, skids, floating text
    this.updateEffects(dt);

    // Camera follow with speed lookahead & slight zoom-out
    let targetX = this.player.x;
    let targetY = this.player.y;
    let targetZoom = 1.04;
    if (pv) {
      const look = 0.38;
      targetX += pv.vx * look;
      targetY += pv.vy * look;
      const spdRatio = Math.min(1, Math.abs(pv.speed) / 420);
      targetZoom = 1.0 - spdRatio * 0.22;
    }
    this.camX = lerp(this.camX, targetX, Math.min(1, dt * 6.5));
    this.camY = lerp(this.camY, targetY, Math.min(1, dt * 6.5));
    this.camZoom = lerp(this.camZoom, targetZoom, Math.min(1, dt * 3.0));

    // Audio continuous update
    const speedRatio = pv ? pv.speed / VEHICLE_SPECS[pv.kind].maxSpeed : 0;
    this.sound.updateContinuous(
      dt,
      Boolean(pv),
      pv ? pv.kind : null,
      speedRatio,
      drifting,
      nearestPoliceDist,
      this.wanted,
      true
    );

    // Fail condition: Health depleted
    if (this.player.hp <= 0) {
      this.player.hp = 0;
      this.mode = 'WASTED';
      this.endReason = 'Afya yako imeisha mtaani Bujumbura.';
      this.sound.playFail();
      this.emitHud();
    }
  }

  private isNitroPressed(): boolean {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touch.nitro;
  }

  private updatePlayerOnFoot(dt: number): void {
    const p = this.player;
    if (p.punchTimer > 0) p.punchTimer -= dt;
    if (p.punchCooldown > 0) p.punchCooldown -= dt;

    let ix = this.touch.moveX;
    let iy = this.touch.moveY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iy += 1;

    const len = Math.hypot(ix, iy);
    const sprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && p.stamina > 8;
    const moveSpeed = sprinting ? 215 : 148;

    if (len > 0.08) {
      ix /= Math.max(1, len);
      iy /= Math.max(1, len);
      p.vx = lerp(p.vx, ix * moveSpeed, dt * 12);
      p.vy = lerp(p.vy, iy * moveSpeed, dt * 12);
      p.angle = Math.atan2(p.vy, p.vx);
      p.walkPhase += dt * (sprinting ? 14 : 9.5);
      if (sprinting) p.stamina = Math.max(0, p.stamina - dt * 22);
      else p.stamina = Math.min(100, p.stamina + dt * 18);

      // Subtle beach sand dust
      if (getSurfaceType(p.x, p.y) === 'sand' && Math.random() < 0.25) {
        this.particles.push({
          x: p.x,
          y: p.y,
          vx: -p.vx * 0.2 + (Math.random() - 0.5) * 18,
          vy: -p.vy * 0.2 + (Math.random() - 0.5) * 18,
          size: 4,
          grow: 8,
          alpha: 0.35,
          life: 0.4,
          maxLife: 0.4,
          color: '#E7CFA0',
          kind: 'dust',
        });
      }
    } else {
      p.vx = lerp(p.vx, 0, dt * 14);
      p.vy = lerp(p.vy, 0, dt * 14);
      p.stamina = Math.min(100, p.stamina + dt * 24);
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Collisions with buildings, roundabout monument & lake edge
    const r = 11;
    p.x = clamp(p.x, WATER_EDGE_X + 12, WORLD_WIDTH - 24);
    p.y = clamp(p.y, 24, WORLD_HEIGHT - 24);
    for (const b of BUILDINGS) {
      if (b.style === 'garage') continue;
      const res = resolveCircleRect(p.x, p.y, r, b.x, b.y, b.w, b.h);
      if (res.hit) {
        p.x += res.nx * res.overlap;
        p.y += res.ny * res.overlap;
      }
    }
    const dM = Math.hypot(p.x - ROUNDABOUT.cx, p.y - ROUNDABOUT.cy);
    if (dM < 22 + r && dM > 0.01) {
      const push = 22 + r - dM;
      p.x += ((p.x - ROUNDABOUT.cx) / dM) * push;
      p.y += ((p.y - ROUNDABOUT.cy) / dM) * push;
    }
  }

  private updatePlayerVehicle(v: Vehicle, dt: number): boolean {
    const spec = VEHICLE_SPECS[v.kind];
    if (v.hornCooldown > 0) v.hornCooldown -= dt;

    let throttle = 0;
    let steerInput = this.touch.moveX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touch.gas) throttle += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touch.brake) throttle -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steerInput -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steerInput += 1;
    steerInput = clamp(steerInput, -1, 1);

    const handbrake = this.keys.has('Space') || this.touch.drift;
    const useNitro = this.isNitroPressed() && this.player.nitro > 2 && throttle >= 0;

    // Decompose velocity into forward & lateral components
    const fx = Math.cos(v.angle);
    const fy = Math.sin(v.angle);
    const rx = -fy;
    const ry = fx;

    let forwardVel = v.vx * fx + v.vy * fy;
    let lateralVel = v.vx * rx + v.vy * ry;

    const surface = getSurfaceType(v.x, v.y);
    const surfaceSpeedFactor = surface === 'sand' ? 0.78 : surface === 'grass' ? 0.85 : 1.0;
    const maxSpd = spec.maxSpeed * surfaceSpeedFactor * (useNitro ? 1.32 : 1.0);
    const accel = spec.accel * (useNitro ? 1.55 : 1.0);

    if (useNitro) {
      this.player.nitro = Math.max(0, this.player.nitro - dt * 28);
      if (Math.random() < 0.75) {
        this.particles.push({
          x: v.x - fx * (spec.length * 0.52),
          y: v.y - fy * (spec.length * 0.52),
          vx: -fx * 120 + (Math.random() - 0.5) * 35,
          vy: -fy * 120 + (Math.random() - 0.5) * 35,
          size: 5 + Math.random() * 4,
          grow: 6,
          alpha: 0.9,
          life: 0.18,
          maxLife: 0.18,
          color: Math.random() > 0.4 ? '#F59E0B' : '#38BDF8',
          kind: 'flame',
        });
      }
    }

    if (throttle > 0) {
      forwardVel += accel * throttle * dt;
    } else if (throttle < 0) {
      if (forwardVel > 25) forwardVel -= spec.brake * dt;
      else forwardVel += spec.accel * 0.6 * throttle * dt;
    } else {
      forwardVel *= Math.pow(0.28, dt);
    }

    if (handbrake) {
      forwardVel *= Math.pow(0.22, dt);
    }

    forwardVel = clamp(forwardVel, -spec.reverseSpeed, maxSpd);

    // Steering scaled by speed
    const speedFactor = clamp(Math.abs(forwardVel) / 130, 0, 1);
    const reverseSign = forwardVel >= -5 ? 1 : -1;
    const turnMultiplier = handbrake ? 1.32 : 1.0;
    v.angle += steerInput * spec.turnRate * turnMultiplier * speedFactor * reverseSign * dt;
    v.steer = lerp(v.steer, steerInput, dt * 12);

    // Lateral grip (drift physics!)
    const activeGrip = handbrake ? spec.driftGrip : spec.grip;
    lateralVel *= Math.exp(-activeGrip * dt);

    const nfx = Math.cos(v.angle);
    const nfy = Math.sin(v.angle);
    const nrx = -nfy;
    const nry = nfx;
    v.vx = nfx * forwardVel + nrx * lateralVel;
    v.vy = nfy * forwardVel + nry * lateralVel;
    v.speed = forwardVel;

    const prevX = v.x;
    const prevY = v.y;
    v.x += v.vx * dt;
    v.y += v.vy * dt;

    // Skid marks & smoke when drifting
    const isDrifting = (handbrake || Math.abs(lateralVel) > 62) && Math.abs(forwardVel) > 95;
    if (isDrifting) {
      const wheelOffset = spec.width * 0.36;
      const rearOffset = spec.length * 0.32;
      if (surface === 'asphalt') {
        for (const side of [-1, 1]) {
          const x1 = prevX - nfx * rearOffset + nrx * wheelOffset * side;
          const y1 = prevY - nfy * rearOffset + nry * wheelOffset * side;
          const x2 = v.x - nfx * rearOffset + nrx * wheelOffset * side;
          const y2 = v.y - nfy * rearOffset + nry * wheelOffset * side;
          this.skids.push({ x1, y1, x2, y2, alpha: 0.42, width: 3.5 });
        }
        if (this.skids.length > 360) this.skids.splice(0, this.skids.length - 360);
      }
      if (Math.random() < 0.65) {
        this.particles.push({
          x: v.x - nfx * rearOffset + (Math.random() - 0.5) * 14,
          y: v.y - nfy * rearOffset + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 28,
          vy: (Math.random() - 0.5) * 28,
          size: 5,
          grow: 18,
          alpha: 0.38,
          life: 0.42,
          maxLife: 0.42,
          color: surface === 'sand' ? '#E7CFA0' : '#E2E8F0',
          kind: 'smoke',
        });
      }
    } else if ((surface === 'sand' || surface === 'grass') && Math.abs(forwardVel) > 75 && Math.random() < 0.45) {
      this.particles.push({
        x: v.x - nfx * (spec.length * 0.4),
        y: v.y - nfy * (spec.length * 0.4),
        vx: (Math.random() - 0.5) * 20,
        vy: (Math.random() - 0.5) * 20,
        size: 4,
        grow: 14,
        alpha: 0.32,
        life: 0.4,
        maxLife: 0.4,
        color: surface === 'sand' ? '#DFC48F' : '#8DA365',
        kind: 'dust',
      });
    }

    // World boundary & building collisions
    this.resolveVehicleEnvironment(v, true);

    // Damage smoke / fire
    this.updateVehicleDamageVisuals(v, dt);

    return isDrifting;
  }

  private resolveVehicleEnvironment(v: Vehicle, isPlayerCar: boolean): void {
    const spec = VEHICLE_SPECS[v.kind];
    const r = spec.width * 0.54;

    if (v.x < WATER_EDGE_X + r + 8) {
      v.x = WATER_EDGE_X + r + 8;
      if (v.vx < -40 && isPlayerCar) {
        this.sound.playCrash(Math.min(1, Math.abs(v.vx) / 300));
        this.shake = Math.max(this.shake, 4);
      }
      v.vx = Math.abs(v.vx) * 0.3;
    }
    if (v.x > WORLD_WIDTH - r - 20) {
      v.x = WORLD_WIDTH - r - 20;
      v.vx = -Math.abs(v.vx) * 0.3;
    }
    if (v.y < r + 20) {
      v.y = r + 20;
      v.vy = Math.abs(v.vy) * 0.3;
    }
    if (v.y > WORLD_HEIGHT - r - 20) {
      v.y = WORLD_HEIGHT - r - 20;
      v.vy = -Math.abs(v.vy) * 0.3;
    }

    for (const b of BUILDINGS) {
      if (b.style === 'garage') continue;
      const res = resolveCircleRect(v.x, v.y, r, b.x, b.y, b.w, b.h);
      if (res.hit) {
        v.x += res.nx * res.overlap;
        v.y += res.ny * res.overlap;
        const vn = v.vx * res.nx + v.vy * res.ny;
        if (vn < -25) {
          const impact = Math.abs(vn);
          v.vx -= (1.32 * vn) * res.nx;
          v.vy -= (1.32 * vn) * res.ny;
          v.vx *= 0.72;
          v.vy *= 0.72;
          if (impact > 95) {
            const dmg = (impact - 75) * 0.085;
            v.hp = Math.max(0, v.hp - dmg);
            this.spawnBurst(v.x - res.nx * r, v.y - res.ny * r, '#FDE047', 6, 120);
            if (isPlayerCar) {
              this.sound.playCrash(Math.min(1, impact / 320));
              this.shake = Math.max(this.shake, clamp(impact / 42, 2, 10));
            }
          }
        }
      }
    }

    // Roundabout monument collision
    const dM = Math.hypot(v.x - ROUNDABOUT.cx, v.y - ROUNDABOUT.cy);
    const monR = 26 + r;
    if (dM < monR && dM > 0.01) {
      const nx = (v.x - ROUNDABOUT.cx) / dM;
      const ny = (v.y - ROUNDABOUT.cy) / dM;
      v.x = ROUNDABOUT.cx + nx * monR;
      v.y = ROUNDABOUT.cy + ny * monR;
      const vn = v.vx * nx + v.vy * ny;
      if (vn < 0) {
        v.vx -= 1.3 * vn * nx;
        v.vy -= 1.3 * vn * ny;
        if (isPlayerCar && Math.abs(vn) > 85) {
          this.sound.playCrash(Math.min(1, Math.abs(vn) / 300));
          this.shake = Math.max(this.shake, 7);
          this.addWantedHeat(0.35, 0);
        }
      }
    }
  }

  private updateVehicleDamageVisuals(v: Vehicle, dt: number): void {
    const ratio = v.hp / v.maxHp;
    if (ratio < 0.5 && !v.wrecked && Math.random() < (1 - ratio) * 0.45) {
      const fx = Math.cos(v.angle);
      const fy = Math.sin(v.angle);
      this.particles.push({
        x: v.x + fx * 16 + (Math.random() - 0.5) * 8,
        y: v.y + fy * 16 + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 20,
        vy: -18 - Math.random() * 18,
        size: 5,
        grow: 14,
        alpha: 0.48,
        life: 0.6,
        maxLife: 0.6,
        color: ratio < 0.25 ? '#1F2937' : '#9CA3AF',
        kind: 'smoke',
      });
    }
    if (v.hp <= 0 && !v.wrecked) {
      v.burnTimer += dt;
      if (Math.random() < 0.8) {
        this.particles.push({
          x: v.x + (Math.random() - 0.5) * 18,
          y: v.y + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 30,
          vy: -35 - Math.random() * 25,
          size: 8,
          grow: 14,
          alpha: 0.9,
          life: 0.35,
          maxLife: 0.35,
          color: Math.random() > 0.5 ? '#EF4444' : '#F59E0B',
          kind: 'flame',
        });
      }
      if (v.burnTimer > 1.8) {
        v.wrecked = true;
        this.spawnBurst(v.x, v.y, '#F97316', 24, 220);
        this.spawnBurst(v.x, v.y, '#1F2937', 16, 120);
        this.sound.playCrash(1);
        this.shake = Math.max(this.shake, 14);
        if (v.isPlayer) {
          this.player.hp -= 55;
          this.tryEnterExitVehicle();
          this.showToast('Gari limelipuka!', 'red');
        }
      }
    }
  }

  private updateTrafficAndPeds(dt: number, previewOnly: boolean): void {
    const pv = this.getPlayerVehicle();

    for (const v of this.vehicles) {
      if (v.isPlayer || v.wrecked) continue;
      if (v.aiRole === 'parked') {
        v.vx *= Math.pow(0.08, dt);
        v.vy *= Math.pow(0.08, dt);
        v.speed = Math.hypot(v.vx, v.vy);
        v.x += v.vx * dt;
        v.y += v.vy * dt;
        this.resolveVehicleEnvironment(v, false);
        this.updateVehicleDamageVisuals(v, dt);
        continue;
      }

      if (v.aiRole === 'police') {
        v.sirenPhase += dt * 11;
        if (this.wanted > 0 && !previewOnly) {
          this.updatePolicePursuit(v, dt);
        } else {
          this.updateLaneAI(v, dt, 125);
        }
      } else {
        this.updateLaneAI(v, dt, v.kind === 'bajaj' ? 105 : v.kind === 'coupe' ? 155 : 122);
      }

      this.resolveVehicleEnvironment(v, false);
      this.updateVehicleDamageVisuals(v, dt);
    }

    // Pedestrians
    for (const p of this.peds) {
      if (p.knockTimer > 0) {
        p.knockTimer -= dt;
        p.vx *= Math.pow(0.08, dt);
        p.vy *= Math.pow(0.08, dt);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        continue;
      }

      let speed = p.speed;
      if (p.fleeTimer > 0) {
        p.fleeTimer -= dt;
        speed = 118;
      }

      p.turnTimer -= dt;
      if (p.turnTimer <= 0) {
        p.turnTimer = 2 + Math.random() * 4;
        p.angle += (Math.random() - 0.5) * 1.4;
      }

      // Flee fast approaching player car
      if (!previewOnly && pv && Math.abs(pv.speed) > 100) {
        const dCar = Math.hypot(p.x - pv.x, p.y - pv.y);
        if (dCar < 95) {
          p.angle = Math.atan2(p.y - pv.y, p.x - pv.x);
          p.fleeTimer = 2.0;
          speed = 135;
        }
        // Check car hitting ped
        if (dCar < VEHICLE_SPECS[pv.kind].width * 0.62 + 8) {
          p.knockTimer = 1.1;
          p.fleeTimer = 5;
          p.vx = pv.vx * 0.85 + (Math.random() - 0.5) * 80;
          p.vy = pv.vy * 0.85 + (Math.random() - 0.5) * 80;
          this.spawnBurst(p.x, p.y, '#EF4444', 7, 90);
          this.shake = Math.max(this.shake, 4);
          this.addWantedHeat(0.95, 1);
          this.addFloat(p.x, p.y - 16, 'POLISI!', '#F87171');
          continue;
        }
      }

      const nx = p.x + Math.cos(p.angle) * speed * dt;
      const ny = p.y + Math.sin(p.angle) * speed * dt;
      if (
        nx < WATER_EDGE_X + 18 ||
        nx > WORLD_WIDTH - 40 ||
        ny < 40 ||
        ny > WORLD_HEIGHT - 40 ||
        this.isInsideBuilding(nx, ny, 10)
      ) {
        p.angle += Math.PI * 0.6 + (Math.random() - 0.5) * 0.5;
      } else {
        p.x = nx;
        p.y = ny;
        p.walkPhase += dt * (speed / 12);
      }
    }
  }

  private updateLaneAI(v: Vehicle, dt: number, cruiseSpeed: number): void {
    const spec = VEHICLE_SPECS[v.kind];
    v.aiTimer -= dt;

    // Obstacle check ahead (another car or player)
    const fx = Math.cos(v.angle);
    const fy = Math.sin(v.angle);
    let blocked = false;
    for (const other of this.vehicles) {
      if (other.id === v.id) continue;
      const dx = other.x - v.x;
      const dy = other.y - v.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 105 && dist > 1) {
        const dot = (dx * fx + dy * fy) / dist;
        if (dot > 0.78) {
          blocked = true;
          break;
        }
      }
    }

    // Turn at ends of map
    const targetSpd = blocked ? 0 : cruiseSpeed;
    v.speed = lerp(v.speed, targetSpd, dt * (blocked ? 4.5 : 2.2));

    let desiredAngle = v.laneDir * (Math.PI / 2);
    // Curve gently around roundabout if close
    const dR = Math.hypot(v.x - ROUNDABOUT.cx, v.y - ROUNDABOUT.cy);
    if (dR < ROUNDABOUT.outerR + 28 && dR > 20) {
      const angTo = Math.atan2(v.y - ROUNDABOUT.cy, v.x - ROUNDABOUT.cx);
      desiredAngle = angTo + Math.PI / 2;
    }

    if (v.x < 680 && v.laneDir === 2) v.laneDir = 0;
    if (v.x > 2960 && v.laneDir === 0) v.laneDir = 2;
    if (v.y < 290 && v.laneDir === 3) v.laneDir = 1;
    if (v.y > 2130 && v.laneDir === 1) v.laneDir = 3;

    const diff = normAngle(desiredAngle - v.angle);
    v.angle += clamp(diff, -spec.turnRate * dt, spec.turnRate * dt);
    v.vx = Math.cos(v.angle) * v.speed;
    v.vy = Math.sin(v.angle) * v.speed;
    v.x += v.vx * dt;
    v.y += v.vy * dt;
  }

  private updatePolicePursuit(v: Vehicle, dt: number): void {
    const spec = VEHICLE_SPECS[v.kind];
    const tx = this.player.x;
    const ty = this.player.y;
    const dx = tx - v.x;
    const dy = ty - v.y;
    const dist = Math.hypot(dx, dy);

    let targetAngle = Math.atan2(dy, dx);

    // Simple obstacle avoidance rays so police steer smartly around buildings
    const probeDist = 66;
    const fx = Math.cos(v.angle);
    const fy = Math.sin(v.angle);
    if (this.isInsideBuilding(v.x + fx * probeDist, v.y + fy * probeDist, 18)) {
      const leftA = v.angle - 0.85;
      const rightA = v.angle + 0.85;
      const leftClear = !this.isInsideBuilding(v.x + Math.cos(leftA) * probeDist, v.y + Math.sin(leftA) * probeDist, 18);
      const rightClear = !this.isInsideBuilding(v.x + Math.cos(rightA) * probeDist, v.y + Math.sin(rightA) * probeDist, 18);
      if (leftClear && !rightClear) targetAngle = leftA;
      else if (rightClear && !leftClear) targetAngle = rightA;
      else targetAngle = v.angle + Math.PI * 0.65;
    }

    // Avoid driving into the monument
    const dM = Math.hypot(v.x - ROUNDABOUT.cx, v.y - ROUNDABOUT.cy);
    if (dM < 86) {
      targetAngle = Math.atan2(v.y - ROUNDABOUT.cy, v.x - ROUNDABOUT.cx) + 1.1;
    }

    const diff = normAngle(targetAngle - v.angle);
    v.angle += clamp(diff, -spec.turnRate * 1.05 * dt, spec.turnRate * 1.05 * dt);

    const maxChase = 205 + this.wanted * 26;
    const desiredSpeed = dist > 55 ? maxChase : 90;
    v.speed = lerp(v.speed, desiredSpeed, dt * 2.8);
    v.vx = Math.cos(v.angle) * v.speed;
    v.vy = Math.sin(v.angle) * v.speed;
    v.x += v.vx * dt;
    v.y += v.vy * dt;

    // On-foot player bumped by police
    if (this.player.inVehicleId === null && dist < 34 && this.player.invulnTimer <= 0) {
      this.player.hp -= 10;
      this.player.invulnTimer = 0.65;
      this.shake = Math.max(this.shake, 5);
      this.sound.playCrash(0.45);
    }
  }

  private resolveVehicleCollisions(dt: number): void {
    void dt;
    for (let i = 0; i < this.vehicles.length; i++) {
      const a = this.vehicles[i];
      const ra = VEHICLE_SPECS[a.kind].width * 0.68;
      const ma = VEHICLE_SPECS[a.kind].mass;
      for (let j = i + 1; j < this.vehicles.length; j++) {
        const b = this.vehicles[j];
        const rb = VEHICLE_SPECS[b.kind].width * 0.68;
        const mb = VEHICLE_SPECS[b.kind].mass;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = ra + rb;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minDist * minDist || d2 < 0.0001) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const overlap = minDist - d;
        const totalM = ma + mb;
        a.x -= nx * overlap * (mb / totalM);
        a.y -= ny * overlap * (mb / totalM);
        b.x += nx * overlap * (ma / totalM);
        b.y += ny * overlap * (ma / totalM);

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const relNorm = rvx * nx + rvy * ny;
        if (relNorm >= 0) continue;

        const restitution = 0.42;
        const imp = (-(1 + restitution) * relNorm) / (1 / ma + 1 / mb);
        a.vx -= (imp / ma) * nx;
        a.vy -= (imp / ma) * ny;
        b.vx += (imp / mb) * nx;
        b.vy += (imp / mb) * ny;

        const severity = Math.abs(relNorm);
        if (severity > 85) {
          const involvesPlayer = a.isPlayer || b.isPlayer;
          const involvesPolice = a.aiRole === 'police' || b.aiRole === 'police';
          const dmg = (severity - 65) * 0.095;
          a.hp = Math.max(0, a.hp - dmg * (mb / totalM));
          b.hp = Math.max(0, b.hp - dmg * (ma / totalM));
          this.spawnBurst((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, '#FDE047', 6, 130);
          if (involvesPlayer) {
            this.sound.playCrash(Math.min(1, severity / 300));
            this.shake = Math.max(this.shake, clamp(severity / 48, 2, 9));
            if (involvesPolice) {
              this.addWantedHeat(0.95, 1);
            } else if (severity > 175) {
              this.addWantedHeat(0.35, 0);
            }
          }
        }
      }
    }
  }

  private updatePickups(dt: number): void {
    const pv = this.getPlayerVehicle();
    const px = this.player.x;
    const py = this.player.y;
    const pickupRadius = pv ? 42 : 28;

    for (const item of this.pickups) {
      item.phase += dt * 3;
      if (item.respawnTimer > 0) {
        item.respawnTimer -= dt;
        continue;
      }
      if (Math.hypot(item.x - px, item.y - py) < pickupRadius) {
        item.respawnTimer = 28;
        if (item.kind === 'cash') {
          this.cash += item.value;
          this.persistSave();
          this.addFloat(item.x, item.y - 16, `+${item.value.toLocaleString()} BIF`, '#FACC15');
          this.sound.playPickup('cash');
        } else if (item.kind === 'medkit') {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + item.value);
          if (pv) pv.hp = Math.min(pv.maxHp, pv.hp + 45);
          this.addFloat(item.x, item.y - 16, `+${item.value} Afya`, '#4ADE80');
          this.sound.playPickup('medkit');
        } else if (item.kind === 'nitro') {
          this.player.nitro = Math.min(100, this.player.nitro + item.value);
          this.addFloat(item.x, item.y - 16, '+NITRO', '#38BDF8');
          this.sound.playPickup('nitro');
        } else if (item.kind === 'starClear') {
          if (this.wanted > 0) {
            this.wanted = Math.max(0, this.wanted - 1);
            this.wantedHeat = this.wanted;
            this.addFloat(item.x, item.y - 16, 'NYOTA -1!', '#60A5FA');
            this.sound.playPickup('starClear');
          } else {
            this.cash += 1500;
            this.addFloat(item.x, item.y - 16, '+1,500 BIF', '#FACC15');
            this.sound.playPickup('cash');
          }
        }
        this.spawnBurst(item.x, item.y, item.kind === 'medkit' ? '#4ADE80' : '#FACC15', 10, 95);
      }
    }
  }

  private updateWantedAndPolice(dt: number): number {
    let minPoliceDist = 9999;
    let activePolice = 0;
    for (const v of this.vehicles) {
      if (v.aiRole === 'police' && !v.wrecked) {
        activePolice++;
        const d = Math.hypot(v.x - this.player.x, v.y - this.player.y);
        if (d < minPoliceDist) minPoliceDist = d;
      }
    }

    if (this.wanted <= 0) {
      this.wantedEscaping = false;
      this.wantedCooldown = 0;
      this.bustProgress = Math.max(0, this.bustProgress - dt * 0.8);
      return minPoliceDist;
    }

    // Spawn additional police reinforcements based on star level
    const desiredPolice = Math.min(6, 1 + this.wanted);
    this.policeSpawnTimer -= dt;
    if (activePolice < desiredPolice && this.policeSpawnTimer <= 0) {
      this.policeSpawnTimer = Math.max(2.5, 6.5 - this.wanted * 0.7);
      // Pick spawn on a road 580-780px away
      const angle = Math.random() * Math.PI * 2;
      const sx = clamp(this.player.x + Math.cos(angle) * 640, 680, 2900);
      const sy = clamp(this.player.y + Math.sin(angle) * 640, 260, 2120);
      if (!this.isInsideBuilding(sx, sy, 32)) {
        this.spawnVehicle('police', sx, sy, Math.atan2(this.player.y - sy, this.player.x - sx), '#1E3A5F', 'police');
      }
    }

    // Escape cooldown when far from all police
    const seenDist = 370 + this.wanted * 35;
    if (minPoliceDist > seenDist) {
      this.wantedEscaping = true;
      this.wantedCooldown -= dt;
      if (this.wantedCooldown <= 0) {
        this.wanted = Math.max(0, this.wanted - 1);
        this.wantedHeat = this.wanted;
        if (this.wanted > 0) {
          this.wantedCooldown = this.wantedMaxCooldown;
          this.showToast(`Umepunguza joto! Nyota ${this.wanted}`, 'emerald');
        } else {
          this.wantedEscaping = false;
          this.showToast('Umefanikiwa kuepuka Polisi!', 'emerald');
          this.sound.playPickup('starClear');
        }
      }
    } else {
      this.wantedEscaping = false;
      this.wantedCooldown = this.wantedMaxCooldown;
    }

    // Bust progress when trapped close to police at low speed
    const pv = this.getPlayerVehicle();
    const mySpeed = pv ? Math.abs(pv.speed) : Math.hypot(this.player.vx, this.player.vy);
    if (minPoliceDist < (pv ? 66 : 44) && mySpeed < 55) {
      this.bustProgress += dt * (pv ? 0.55 : 0.85);
      if (this.bustProgress >= 1) {
        this.bustProgress = 1;
        this.mode = 'BUSTED';
        this.endReason = 'Polisi wamekukamata baada ya kukuzingira.';
        this.sound.playFail();
        this.emitHud();
      }
    } else {
      this.bustProgress = Math.max(0, this.bustProgress - dt * 0.45);
    }

    return minPoliceDist;
  }

  private updateMission(dt: number): void {
    const m = this.activeMission;
    if (!m) return;

    if (this.missionTimeLeft > 0) {
      this.missionTimeLeft -= dt;
      if (this.missionTimeLeft <= 0) {
        this.missionTimeLeft = 0;
        this.mode = 'WASTED';
        this.endReason = `Muda umeisha kwenye misheni "${m.title}".`;
        this.sound.playFail();
        this.emitHud();
        return;
      }
    }

    const step = m.steps[this.missionStepIndex];
    if (!step) return;

    const pv = this.getPlayerVehicle();
    const dist = Math.hypot(this.player.x - step.x, this.player.y - step.y);

    let done = false;
    if (step.type === 'pickup_vehicle') {
      if (pv && (!step.requiredKind || pv.kind === step.requiredKind)) {
        done = true;
      }
    } else if (step.type === 'go_to' || step.type === 'collect') {
      if (dist <= step.radius) {
        if (step.requireWantedZero && this.wanted > 0) {
          // Wait until player clears stars
        } else {
          done = true;
        }
      }
    }

    if (done) {
      if (step.triggerWanted && step.triggerWanted > 0) {
        this.addWantedHeat(step.triggerWanted, step.triggerWanted);
      }
      this.sound.playCheckpoint();
      this.spawnBurst(step.x, step.y, '#FACC15', 14, 150);

      if (this.missionStepIndex + 1 < m.steps.length) {
        this.missionStepIndex++;
        const nextStep = m.steps[this.missionStepIndex];
        this.prepareMissionStep(nextStep);
        this.addFloat(this.player.x, this.player.y - 28, 'VIZURI!', '#4ADE80');
        this.showToast(nextStep.label, 'emerald');
      } else {
        // Mission Complete!
        const timeBonus = this.missionTimeLeft > 0 ? Math.floor(this.missionTimeLeft * 200) : 0;
        const total = m.reward + timeBonus;
        this.cash += total;
        this.lastMissionReward = m.reward;
        this.lastMissionTimeBonus = timeBonus;
        this.lastMissionTitle = m.title;

        if (!this.save.completedMissionIds.includes(m.id)) {
          this.save.completedMissionIds.push(m.id);
        }
        const mIdx = MISSIONS.findIndex((x) => x.id === m.id);
        if (mIdx >= this.save.nextMissionIndex) {
          this.save.nextMissionIndex = mIdx + 1;
        }
        this.save.missionsCompletedCount += 1;
        this.persistSave();

        this.wanted = 0;
        this.wantedHeat = 0;
        this.bustProgress = 0;
        this.activeMission = null;
        this.spawnBurst(this.player.x, this.player.y, '#FACC15', 30, 220);
        this.spawnBurst(this.player.x, this.player.y, '#10B981', 20, 180);
        this.sound.playMissionComplete();
        this.mode = 'MISSION_COMPLETE';
        this.emitHud();
      }
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.size += p.grow * dt;
      p.vx *= Math.pow(0.25, dt);
      p.vy *= Math.pow(0.25, dt);
    }

    for (let i = this.skids.length - 1; i >= 0; i--) {
      this.skids[i].alpha -= dt * 0.018;
      if (this.skids[i].alpha <= 0.02) this.skids.splice(i, 1);
    }

    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= dt;
      f.y -= dt * 38;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
  }

  private getDayPhaseInfo(): { duskAlpha: number; label: string; warmTint: number } {
    // 0.0 morning, 0.35 noon, 0.65 golden hour, 0.85 warm twilight
    const d = this.dayTime;
    if (d < 0.5) return { duskAlpha: 0, warmTint: 0.04, label: 'Mchana' };
    if (d < 0.72) {
      const t = (d - 0.5) / 0.22;
      return { duskAlpha: t * 0.14, warmTint: 0.08 + t * 0.14, label: 'Jioni' };
    }
    if (d < 0.9) {
      const t = (d - 0.72) / 0.18;
      return { duskAlpha: 0.14 + Math.sin(t * Math.PI) * 0.14, warmTint: 0.12, label: 'Magharibi' };
    }
    const t = (d - 0.9) / 0.1;
    return { duskAlpha: (1 - t) * 0.12, warmTint: 0.04, label: 'Asubuhi' };
  }

  // ==================== RENDERING ====================
  private render(): void {
    const ctx = this.ctx;
    const w = this.viewW;
    const h = this.viewH;
    const day = this.getDayPhaseInfo();

    ctx.save();
    ctx.fillStyle = '#0F5C73';
    ctx.fillRect(0, 0, w, h);

    // Camera transform + micro screen shake
    const sx = (Math.random() - 0.5) * this.shake * 2;
    const sy = (Math.random() - 0.5) * this.shake * 2;
    ctx.translate(w / 2 + sx, h / 2 + sy);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    const halfW = w / (2 * this.camZoom) + 180;
    const halfH = h / (2 * this.camZoom) + 180;
    const minX = this.camX - halfW;
    const maxX = this.camX + halfW;
    const minY = this.camY - halfH;
    const maxY = this.camY + halfH;

    // 1. Base tropical land
    ctx.fillStyle = '#6A8F52';
    ctx.fillRect(WATER_EDGE_X - 40, 0, WORLD_WIDTH - WATER_EDGE_X + 120, WORLD_HEIGHT);

    // Subtle hillside green shading in Rohero East
    const hillGrad = ctx.createLinearGradient(2650, 0, WORLD_WIDTH, 0);
    hillGrad.addColorStop(0, 'rgba(72, 110, 52, 0)');
    hillGrad.addColorStop(1, 'rgba(46, 82, 42, 0.55)');
    ctx.fillStyle = hillGrad;
    ctx.fillRect(2650, 0, WORLD_WIDTH - 2650, WORLD_HEIGHT);

    // 2. Plage Saga sandy beach strip
    ctx.fillStyle = '#E6CC97';
    ctx.beginPath();
    ctx.moveTo(WATER_EDGE_X - 40, 0);
    ctx.lineTo(BEACH_EDGE_X + 20, 0);
    for (let y = 0; y <= 1680; y += 60) {
      ctx.lineTo(BEACH_EDGE_X + 12 + Math.sin(y * 0.008) * 14, y);
    }
    ctx.lineTo(WATER_EDGE_X - 40, 1700);
    ctx.closePath();
    ctx.fill();

    // Concrete port apron in southwest
    ctx.fillStyle = '#9BA1A6';
    ctx.fillRect(410, 1680, 1200, 540);

    // 3. Lake Tanganyika shimmering water + animated shoreline foam
    const waterGrad = ctx.createLinearGradient(0, 0, WATER_EDGE_X + 30, 0);
    waterGrad.addColorStop(0, '#094359');
    waterGrad.addColorStop(0.68, '#0E647F');
    waterGrad.addColorStop(1, '#1C8DA8');
    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let y = 0; y <= WORLD_HEIGHT; y += 60) {
      const wave = Math.sin(y * 0.008) * 18 + Math.sin(this.simTime * 2 + y * 0.02) * 3;
      ctx.lineTo(WATER_EDGE_X + wave, y);
    }
    ctx.lineTo(0, WORLD_HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Shoreline white foam ribbon
    ctx.strokeStyle = 'rgba(255,255,255,0.58)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let y = 0; y <= WORLD_HEIGHT; y += 60) {
      const wave = Math.sin(y * 0.008) * 18 + Math.sin(this.simTime * 2.2 + y * 0.025) * 4;
      if (y === 0) ctx.moveTo(WATER_EDGE_X + wave, y);
      else ctx.lineTo(WATER_EDGE_X + wave, y);
    }
    ctx.stroke();

    // Subtle sunlit ripples on Lake Tanganyika
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 22; i++) {
      const rx = 60 + ((i * 73) % 310);
      const ry = ((i * 137 + this.simTime * 16) % (WORLD_HEIGHT - 120)) + 60;
      if (ry < minY || ry > maxY) continue;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + 28 + Math.sin(this.simTime * 2 + i) * 8, ry);
      ctx.stroke();
    }

    // Wooden piers & bobbing boats
    for (const pier of PIERS) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(pier.x + 6, pier.y + 8, pier.w, pier.h);
      ctx.fillStyle = '#7C5432';
      ctx.fillRect(pier.x, pier.y, pier.w, pier.h);
      ctx.fillStyle = '#9C6F44';
      for (let px = pier.x + 8; px < pier.x + pier.w - 4; px += 12) {
        ctx.fillRect(px, pier.y + 2, 7, pier.h - 4);
      }
    }
    for (const boat of BOATS) {
      if (boat.y < minY || boat.y > maxY) continue;
      const bob = Math.sin(this.simTime * 2 + boat.phase) * 3;
      ctx.save();
      ctx.translate(boat.x, boat.y + bob);
      ctx.rotate(boat.angle + Math.sin(this.simTime * 1.4 + boat.phase) * 0.04);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(4, 5, boat.length * 0.52, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = boat.color;
      ctx.beginPath();
      ctx.moveTo(boat.length * 0.55, 0);
      ctx.quadraticCurveTo(boat.length * 0.2, 13, -boat.length * 0.5, 10);
      ctx.lineTo(-boat.length * 0.5, -10);
      ctx.quadraticCurveTo(boat.length * 0.2, -13, boat.length * 0.55, 0);
      ctx.fill();
      ctx.fillStyle = '#78350F';
      ctx.fillRect(-boat.length * 0.28, -7, boat.length * 0.45, 14);
      ctx.restore();
    }

    // 4. Sidewalks & Asphalt Roads
    const swPad = 18;
    ctx.fillStyle = '#C9C1B1';
    for (const r of ROADS_H) {
      ctx.fillRect(r.start - swPad, r.coord - r.width / 2 - swPad, r.end - r.start + swPad * 2, r.width + swPad * 2);
    }
    for (const r of ROADS_V) {
      ctx.fillRect(r.coord - r.width / 2 - swPad, r.start - swPad, r.width + swPad * 2, r.end - r.start + swPad * 2);
    }

    // Asphalt base
    ctx.fillStyle = '#363C45';
    for (const r of ROADS_H) {
      ctx.fillRect(r.start, r.coord - r.width / 2, r.end - r.start, r.width);
    }
    for (const r of ROADS_V) {
      ctx.fillRect(r.coord - r.width / 2, r.start, r.width, r.end - r.start);
    }

    // Roundabout asphalt ring
    ctx.fillStyle = '#C9C1B1';
    ctx.beginPath();
    ctx.arc(ROUNDABOUT.cx, ROUNDABOUT.cy, ROUNDABOUT.outerR + 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#363C45';
    ctx.beginPath();
    ctx.arc(ROUNDABOUT.cx, ROUNDABOUT.cy, ROUNDABOUT.outerR, 0, Math.PI * 2);
    ctx.fill();

    // Dashed yellow centerlines
    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([22, 20]);
    for (const r of ROADS_H) {
      ctx.beginPath();
      ctx.moveTo(r.start + 12, r.coord);
      ctx.lineTo(r.end - 12, r.coord);
      ctx.stroke();
    }
    for (const r of ROADS_V) {
      ctx.beginPath();
      ctx.moveTo(r.coord, r.start + 12);
      ctx.lineTo(r.coord, r.end - 12);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Zebra crosswalks at intersections
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    for (const rh of ROADS_H) {
      for (const rv of ROADS_V) {
        if (Math.hypot(rv.coord - ROUNDABOUT.cx, rh.coord - ROUNDABOUT.cy) < 40) continue;
        if (rv.coord < minX - 100 || rv.coord > maxX + 100 || rh.coord < minY - 100 || rh.coord > maxY + 100) continue;
        for (let k = -42; k <= 42; k += 16) {
          ctx.fillRect(rv.coord + k - 4, rh.coord - rh.width / 2 - 14, 8, 18);
          ctx.fillRect(rv.coord + k - 4, rh.coord + rh.width / 2 - 4, 8, 18);
        }
      }
    }

    // Roundabout inner garden + golden monument obelisk
    ctx.fillStyle = '#4F7A42';
    ctx.beginPath();
    ctx.arc(ROUNDABOUT.cx, ROUNDABOUT.cy, ROUNDABOUT.innerR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#E5DEC9';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Inner plaza stone ring
    ctx.fillStyle = '#D8CEBA';
    ctx.beginPath();
    ctx.arc(ROUNDABOUT.cx, ROUNDABOUT.cy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0E647F';
    ctx.beginPath();
    ctx.arc(ROUNDABOUT.cx, ROUNDABOUT.cy, 25, 0, Math.PI * 2);
    ctx.fill();
    // Place de l'Indépendance monument pillar
    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.arc(ROUNDABOUT.cx + 8, ROUNDABOUT.cy + 10, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(ROUNDABOUT.cx, ROUNDABOUT.cy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(ROUNDABOUT.cx - 2, ROUNDABOUT.cy - 2, 7, 0, Math.PI * 2);
    ctx.fill();

    // 5. Garage Paint & Repair Bays
    for (const g of GARAGES) {
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(g.x, g.y, g.w, g.h);
      ctx.strokeStyle = '#EAB308';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(g.x + 5, g.y + 5, g.w - 10, g.h - 10);
      ctx.setLineDash([]);
      ctx.fillStyle = '#FACC15';
      ctx.font = 'bold 13px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RANGI / GARA', g.x + g.w / 2, g.y + g.h / 2 - 4);
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.fillText('5,000 BIF', g.x + g.w / 2, g.y + g.h / 2 + 14);
    }

    // 6. Skid marks on asphalt
    for (const s of this.skids) {
      ctx.strokeStyle = `rgba(17, 24, 39, ${s.alpha})`;
      ctx.lineWidth = s.width;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }

    // 7. Mission Beacon Ring (under cars & player)
    this.renderMissionBeacon(ctx);

    // 8. Pickups
    for (const item of this.pickups) {
      if (item.respawnTimer > 0) continue;
      if (item.x < minX || item.x > maxX || item.y < minY || item.y > maxY) continue;
      const bob = Math.sin(item.phase) * 3;
      const pulse = 1 + Math.sin(item.phase * 1.5) * 0.14;
      ctx.save();
      ctx.translate(item.x, item.y + bob);
      const glowColor =
        item.kind === 'cash'
          ? 'rgba(250, 204, 21, 0.35)'
          : item.kind === 'medkit'
            ? 'rgba(74, 222, 128, 0.38)'
            : item.kind === 'nitro'
              ? 'rgba(56, 189, 248, 0.38)'
              : 'rgba(96, 165, 250, 0.42)';
      ctx.fillStyle = glowColor;
      ctx.beginPath();
      ctx.arc(0, 0, 17 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle =
        item.kind === 'cash'
          ? '#FACC15'
          : item.kind === 'medkit'
            ? '#16A34A'
            : item.kind === 'nitro'
              ? '#0284C7'
              : '#1D4ED8';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 12px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        item.kind === 'cash' ? '$' : item.kind === 'medkit' ? '+' : item.kind === 'nitro' ? 'N' : '★',
        0,
        0.5
      );
      ctx.restore();
    }

    // 9. Pedestrians
    for (const p of this.peds) {
      if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;
      this.drawCharacter(ctx, p.x, p.y, p.angle, p.shirt, p.skin, p.pants, p.walkPhase, 0, p.knockTimer > 0);
    }

    // 10. Vehicles
    for (const v of this.vehicles) {
      if (v.x < minX || v.x > maxX || v.y < minY || v.y > maxY) continue;
      this.drawVehicle(ctx, v, day.duskAlpha > 0.08);
    }

    // 11. Player on foot
    if (this.player.inVehicleId === null) {
      this.drawCharacter(
        ctx,
        this.player.x,
        this.player.y,
        this.player.angle,
        '#FACC15',
        '#6B4226',
        '#0F172A',
        this.player.walkPhase,
        this.player.punchTimer,
        false,
        true
      );
    }

    // 12. Floating `[E]` prompt above nearest vehicle when on foot
    if (this.mode === 'PLAYING' && this.player.inVehicleId === null) {
      const near = this.findClosestVehicle(78);
      if (near) {
        ctx.save();
        ctx.translate(near.x, near.y - 34 + Math.sin(this.simTime * 6) * 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.beginPath();
        ctx.roundRect(-42, -13, 84, 24, 6);
        ctx.fill();
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '700 11px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('E · PANDA', 0, -0.5);
        ctx.restore();
      }
    }

    // 13. Extruded 2.5D Buildings (true GTA top-down perspective!)
    for (const b of BUILDINGS) {
      if (b.x + b.w < minX - 100 || b.x > maxX + 100 || b.y + b.h < minY - 100 || b.y > maxY + 100) continue;
      this.drawBuilding25D(ctx, b);
    }

    // 14. Beach umbrellas & Swaying tropical trees
    for (const u of UMBRELLAS) {
      if (u.x < minX || u.x > maxX || u.y < minY || u.y > maxY) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.arc(u.x + 5, u.y + 6, u.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = u.color;
      ctx.beginPath();
      ctx.arc(u.x, u.y, u.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(u.x, u.y);
        ctx.arc(u.x, u.y, u.r, i * (Math.PI / 2), i * (Math.PI / 2) + 0.48);
        ctx.closePath();
        ctx.fill();
      }
    }

    for (const tr of TREES) {
      if (tr.x < minX - 40 || tr.x > maxX + 40 || tr.y < minY - 40 || tr.y > maxY + 40) continue;
      this.drawTree(ctx, tr);
    }

    // 15. Particles
    for (const p of this.particles) {
      const t = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = p.alpha * t;
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 16. Floating world text
    for (const f of this.floats) {
      const a = Math.max(0, f.life / f.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = '800 15px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.lineWidth = 4;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    ctx.restore();

    // 17. Subtle daylight/golden-hour color grading overlay
    if (day.warmTint > 0.01) {
      ctx.fillStyle = `rgba(245, 158, 11, ${day.warmTint})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (day.duskAlpha > 0.01) {
      ctx.fillStyle = `rgba(15, 23, 42, ${day.duskAlpha})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 18. Screen-edge mission directional arrow
    if (this.mode === 'PLAYING') {
      this.renderMissionEdgeArrow(ctx, w, h);
    }
  }

  private drawBuilding25D(ctx: CanvasRenderingContext2D, b: Building): void {
    const { x, y, w, h, height } = b;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const factor = height * 0.00052;
    const dx = clamp((cx - this.camX) * factor, -28, 28);
    const dy = clamp((cy - this.camY) * factor, -28, 28);

    // Cast sun shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.fillRect(x + height * 0.45, y + height * 0.52, w, h);

    const rx = x + dx;
    const ry = y + dy;

    // Extruded walls connecting base to roof
    ctx.fillStyle = b.wallColor;
    // Left wall
    if (dx > 0) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(rx, ry);
      ctx.lineTo(rx, ry + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();
    }
    // Right wall
    if (dx < 0) {
      ctx.beginPath();
      ctx.moveTo(x + w, y);
      ctx.lineTo(rx + w, ry);
      ctx.lineTo(rx + w, ry + h);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      ctx.fill();
    }
    // Top wall
    if (dy > 0) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(rx, ry);
      ctx.lineTo(rx + w, ry);
      ctx.lineTo(x + w, y);
      ctx.closePath();
      ctx.fill();
    }
    // Bottom wall (slightly shaded)
    if (dy < 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(rx, ry + h);
      ctx.lineTo(rx + w, ry + h);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = b.wallColor;
    }

    // Roof base
    ctx.fillStyle = b.roofColor;
    ctx.fillRect(rx, ry, w, h);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rx, ry, w, h);

    // Style-specific roof artistry
    if (b.style === 'market') {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      for (let sx = rx + 8; sx < rx + w - 8; sx += 20) {
        ctx.fillRect(sx, ry + 3, 9, h - 6);
      }
    } else if (b.style === 'villa') {
      // Pitched terracotta ridge line
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx + 12, ry + h / 2);
      ctx.lineTo(rx + w - 12, ry + h / 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.14)';
      ctx.strokeRect(rx + 10, ry + 10, w - 20, h - 20);
    } else if (b.style === 'container') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let sx = rx + 8; sx < rx + w - 6; sx += 12) {
        ctx.fillRect(sx, ry + 2, 4, h - 4);
      }
    } else if (b.style === 'bank' || b.style === 'modern') {
      ctx.strokeStyle = b.accent || 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 3;
      ctx.strokeRect(rx + 8, ry + 8, w - 16, h - 16);
      // Rooftop AC/skylight
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(rx + w * 0.22, ry + h * 0.26, w * 0.24, h * 0.42);
      ctx.fillStyle = 'rgba(15,23,42,0.28)';
      ctx.fillRect(rx + w * 0.62, ry + h * 0.3, w * 0.16, h * 0.24);
    } else if (b.style === 'beachBar') {
      ctx.fillStyle = 'rgba(254, 243, 199, 0.25)';
      ctx.fillRect(rx + 6, ry + 6, w - 12, h - 12);
    }

    if (b.label) {
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '700 11px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(15,23,42,0.6)';
      ctx.lineWidth = 3;
      ctx.strokeText(b.label, rx + w / 2, ry + h / 2);
      ctx.fillText(b.label, rx + w / 2, ry + h / 2);
    }
  }

  private drawTree(ctx: CanvasRenderingContext2D, tr: { x: number; y: number; r: number; kind: string; phase: number }): void {
    const swayX = Math.sin(this.simTime * 1.4 + tr.phase) * 2.5;
    const swayY = Math.cos(this.simTime * 1.1 + tr.phase) * 1.8;

    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.arc(tr.x + 6, tr.y + 8, tr.r * 0.85, 0, Math.PI * 2);
    ctx.fill();

    if (tr.kind === 'palm') {
      const cx = tr.x + swayX;
      const cy = tr.y + swayY;
      ctx.fillStyle = '#2F6F36';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + tr.phase;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(tr.r * 0.65, -6, tr.r * 1.18, 0);
        ctx.quadraticCurveTo(tr.r * 0.65, 6, 0, 0);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#4E9A47';
      ctx.beginPath();
      ctx.arc(cx, cy, tr.r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    } else if (tr.kind === 'flamboyant') {
      ctx.fillStyle = '#3F6A36';
      ctx.beginPath();
      ctx.arc(tr.x + swayX * 0.5, tr.y + swayY * 0.5, tr.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EA580C';
      ctx.beginPath();
      ctx.arc(tr.x + swayX * 0.6 + 4, tr.y + swayY * 0.6 - 3, tr.r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#3D6E3B';
      ctx.beginPath();
      ctx.arc(tr.x + swayX * 0.4, tr.y + swayY * 0.4, tr.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#538C48';
      ctx.beginPath();
      ctx.arc(tr.x + swayX * 0.5 - 4, tr.y + swayY * 0.5 - 4, tr.r * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawVehicle(ctx: CanvasRenderingContext2D, v: Vehicle, headlightsOn: boolean): void {
    const spec = VEHICLE_SPECS[v.kind];
    const hl = spec.length / 2;
    const hw = spec.width / 2;

    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(v.angle);

    // Headlight cones at dusk/golden hour
    if (headlightsOn && !v.wrecked) {
      const grad = ctx.createLinearGradient(hl, 0, hl + 120, 0);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
      grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(hl, -hw * 0.6);
      ctx.lineTo(hl + 120, -hw * 2.2);
      ctx.lineTo(hl + 120, hw * 2.2);
      ctx.lineTo(hl, hw * 0.6);
      ctx.closePath();
      ctx.fill();
    }

    // Drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.roundRect(-hl + 4, -hw + 5, spec.length, spec.width, v.kind === 'bajaj' ? 9 : 6);
    ctx.fill();

    // Tires
    ctx.fillStyle = '#111827';
    ctx.fillRect(-hl + 6, -hw - 2, 11, 4);
    ctx.fillRect(-hl + 6, hw - 2, 11, 4);
    if (v.kind !== 'bajaj') {
      ctx.fillRect(hl - 17, -hw - 2, 11, 4);
      ctx.fillRect(hl - 17, hw - 2, 11, 4);
    }

    // Chassis body
    ctx.fillStyle = v.wrecked ? '#292524' : v.color;
    ctx.beginPath();
    if (v.kind === 'bajaj') {
      ctx.moveTo(hl, 0);
      ctx.quadraticCurveTo(hl - 4, -hw, 0, -hw);
      ctx.lineTo(-hl, -hw);
      ctx.lineTo(-hl, hw);
      ctx.lineTo(0, hw);
      ctx.quadraticCurveTo(hl - 4, hw, hl, 0);
    } else {
      ctx.roundRect(-hl, -hw, spec.length, spec.width, 6);
    }
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Burundi signature vehicle details
    if (v.kind === 'taxi') {
      // Iconic white Probox with Burundi blue taxi stripe
      ctx.fillStyle = '#0284C7';
      ctx.fillRect(-hl + 4, -hw, spec.length - 8, 4.5);
      ctx.fillRect(-hl + 4, hw - 4.5, spec.length - 8, 4.5);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-hl * 0.25, -hw + 5, spec.length * 0.42, spec.width - 10);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-5, -7, 8, 14); // taxi sign
    } else if (v.kind === 'bajaj') {
      ctx.fillStyle = '#16A34A';
      ctx.fillRect(-hl + 2, -hw + 3, spec.length * 0.55, spec.width - 6);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(hl * 0.22, -hw + 5, 6, spec.width - 10);
    } else if (v.kind === 'pickup') {
      // Open cargo bed
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-hl + 4, -hw + 4, spec.length * 0.42, spec.width - 8);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(hl * 0.08, -hw + 4, spec.length * 0.24, spec.width - 8);
    } else if (v.kind === 'coupe') {
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.fillRect(-hl, -3, spec.length, 6); // racing stripe
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-hl * 0.3, -hw + 4, spec.length * 0.38, spec.width - 8);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-hl + 1, -hw + 2, 5, spec.width - 4); // rear spoiler
    } else if (v.kind === 'van') {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(hl * 0.3, -hw + 4, 8, spec.width - 8);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-hl + 10, -hw + 6, spec.length * 0.5, spec.width - 12);
    } else if (v.kind === 'police') {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-hl * 0.28, -hw + 1, spec.length * 0.56, spec.width - 2);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-hl * 0.16, -hw + 5, spec.length * 0.32, spec.width - 10);
      // Flashing red/blue siren bar
      const redOn = Math.sin(v.sirenPhase) > 0;
      const showLights = this.wanted > 0 || v.isPlayer;
      if (showLights) {
        ctx.fillStyle = redOn ? '#EF4444' : '#3B82F6';
        ctx.fillRect(-4, -hw + 4, 6, 8);
        ctx.fillStyle = redOn ? '#3B82F6' : '#EF4444';
        ctx.fillRect(-4, hw - 12, 6, 8);
        // Subtle glow halo
        ctx.fillStyle = redOn ? 'rgba(239,68,68,0.28)' : 'rgba(59,130,246,0.28)';
        ctx.beginPath();
        ctx.arc(0, redOn ? -hw : hw, 24, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(-4, -hw + 4, 6, 8);
        ctx.fillStyle = '#3B82F6';
        ctx.fillRect(-4, hw - 12, 6, 8);
      }
    }

    // Windshield glare
    if (v.kind !== 'bajaj') {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.fillRect(hl * 0.12, -hw + 4, 6, spec.width - 8);
    }

    // Mission target ring indicator on required vehicle
    if (
      this.activeMission &&
      v.isMissionSpawn &&
      !v.isPlayer &&
      this.activeMission.steps[this.missionStepIndex]?.type === 'pickup_vehicle'
    ) {
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, hl + 10 + Math.sin(this.simTime * 7) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Brake lights
    ctx.fillStyle = v.isPlayer && (this.keys.has('KeyS') || this.keys.has('Space') || this.touch.brake) ? '#FF2E2E' : '#991B1B';
    ctx.fillRect(-hl, -hw + 3, 3, 5);
    ctx.fillRect(-hl, hw - 8, 3, 5);

    ctx.restore();
  }

  private drawCharacter(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    shirt: string,
    skin: string,
    pants: string,
    walkPhase: number,
    punchTimer: number,
    knocked: boolean,
    isPlayer = false
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    if (isPlayer) {
      // Subtle crisp locator ring beneath player
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (knocked) {
      ctx.fillStyle = pants;
      ctx.fillRect(-12, -4, 12, 8);
      ctx.fillStyle = shirt;
      ctx.fillRect(-2, -6, 11, 12);
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(12, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const swing = Math.sin(walkPhase) * 4;
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(3, 4, 9, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Arms
    const punchReach = punchTimer > 0 ? 9 : 0;
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(swing + punchReach, -9, 3.8, 0, Math.PI * 2);
    ctx.arc(-swing, 9, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Shoulders/torso
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.roundRect(-6, -9, 12, 18, 5);
    ctx.fill();

    // Head
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1C1917';
    ctx.beginPath();
    ctx.arc(-1, 0, 5.5, Math.PI * 0.55, Math.PI * 1.45);
    ctx.fill();

    ctx.restore();
  }

  private renderMissionBeacon(ctx: CanvasRenderingContext2D): void {
    const m = this.activeMission;
    if (!m) return;
    const step = m.steps[this.missionStepIndex];
    if (!step) return;
    const pulse = 0.85 + Math.sin(this.simTime * 5) * 0.15;
    const isBlocked = Boolean(step.requireWantedZero && this.wanted > 0);
    const color = isBlocked ? '#EF4444' : '#FACC15';

    ctx.save();
    ctx.translate(step.x, step.y);
    ctx.fillStyle = isBlocked ? 'rgba(239, 68, 68, 0.18)' : 'rgba(250, 204, 21, 0.2)';
    ctx.beginPath();
    ctx.arc(0, 0, step.radius * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, step.radius * 0.88, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderMissionEdgeArrow(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const m = this.activeMission;
    if (!m) return;
    const step = m.steps[this.missionStepIndex];
    if (!step) return;

    const sx = (step.x - this.camX) * this.camZoom + w / 2;
    const sy = (step.y - this.camY) * this.camZoom + h / 2;
    if (sx > 60 && sx < w - 60 && sy > 70 && sy < h - 70) return;

    const ang = Math.atan2(sy - h / 2, sx - w / 2);
    const padX = Math.min(w / 2 - 48, 420);
    const padY = Math.min(h / 2 - 80, 300);
    const ax = w / 2 + Math.cos(ang) * padX;
    const ay = h / 2 + Math.sin(ang) * padY;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = step.requireWantedZero && this.wanted > 0 ? '#EF4444' : '#FACC15';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private renderMinimap(): void {
    const ctx = this.minimapCtx;
    const canvas = this.minimapCanvas;
    if (!ctx || !canvas) return;
    const size = canvas.width;
    const r = size / 2;
    const scale = 0.088;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(r, r, r - 2, 0, Math.PI * 2);
    ctx.clip();

    // Base land
    ctx.fillStyle = '#334C2C';
    ctx.fillRect(0, 0, size, size);

    ctx.translate(r, r);
    ctx.scale(scale, scale);
    ctx.translate(-this.player.x, -this.player.y);

    // Water & beach
    ctx.fillStyle = '#0E647F';
    ctx.fillRect(0, 0, WATER_EDGE_X, WORLD_HEIGHT);
    ctx.fillStyle = '#D9BE84';
    ctx.fillRect(WATER_EDGE_X, 0, 120, WORLD_HEIGHT);

    // Roads
    ctx.fillStyle = '#94A3B8';
    for (const rd of ALL_ROADS) {
      if (rd.orientation === 'h') ctx.fillRect(rd.start, rd.coord - 56, rd.end - rd.start, 112);
      else ctx.fillRect(rd.coord - 56, rd.start, 112, rd.end - rd.start);
    }
    ctx.beginPath();
    ctx.arc(ROUNDABOUT.cx, ROUNDABOUT.cy, ROUNDABOUT.outerR, 0, Math.PI * 2);
    ctx.fill();

    // Garages (emerald square)
    ctx.fillStyle = '#10B981';
    for (const g of GARAGES) {
      ctx.fillRect(g.x + 15, g.y + 15, g.w - 30, g.h - 30);
    }

    // Police blips
    const blink = Math.sin(this.simTime * 14) > 0;
    for (const v of this.vehicles) {
      if (v.aiRole === 'police' && !v.wrecked) {
        ctx.fillStyle = this.wanted > 0 ? (blink ? '#EF4444' : '#3B82F6') : '#60A5FA';
        ctx.beginPath();
        ctx.arc(v.x, v.y, 44, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Mission beacon
    const step = this.activeMission?.steps[this.missionStepIndex];
    if (step) {
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(step.x, step.y, 72 + Math.sin(this.simTime * 7) * 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 18;
      ctx.stroke();
    }

    ctx.restore();

    // Player chevron at center
    ctx.save();
    ctx.translate(r, r);
    ctx.rotate(this.player.angle);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-6, -5.5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Rim ring
    ctx.strokeStyle = this.wanted > 0 ? (blink ? '#EF4444' : '#3B82F6') : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(r, r, r - 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  private emitHud(): void {
    const pv = this.getPlayerVehicle();
    const nearV = pv ? null : this.findClosestVehicle(78);
    const garage = getNearestGarage(this.player.x, this.player.y, 35);
    const m = this.activeMission;
    const step = m ? m.steps[this.missionStepIndex] : null;
    const policeActiveCount = this.vehicles.filter((v) => v.aiRole === 'police' && !v.wrecked).length;
    const nextIdx = this.save.nextMissionIndex;

    this.onHud({
      mode: this.mode,
      cash: this.cash,
      bestCash: Math.max(this.save.bestCash, this.cash),
      hp: Math.round(this.player.hp),
      maxHp: this.player.maxHp,
      wanted: this.wanted,
      wantedCooldownRatio: this.wanted > 0 ? clamp(this.wantedCooldown / this.wantedMaxCooldown, 0, 1) : 0,
      wantedEscaping: this.wantedEscaping,
      bustProgress: this.bustProgress,
      district: getDistrictName(this.player.x, this.player.y),
      inVehicle: Boolean(pv),
      vehicleLabel: pv ? VEHICLE_SPECS[pv.kind].label : '',
      vehicleHp: pv ? Math.round(pv.hp) : 0,
      vehicleMaxHp: pv ? pv.maxHp : 100,
      speedKmh: pv ? Math.round(Math.abs(pv.speed) * 0.28) : 0,
      nitro: Math.round(this.player.nitro),
      nearVehicleLabel: nearV ? VEHICLE_SPECS[nearV.kind].label : null,
      nearGarageCost: garage ? garage.cost : null,
      canAffordGarage: garage ? this.cash >= garage.cost : false,
      missionActive: Boolean(m && step),
      missionId: m ? m.id : 0,
      missionTitle: m ? m.title : '',
      missionStepLabel: step ? step.label : '',
      missionStepIndex: this.missionStepIndex,
      missionStepTotal: m ? m.steps.length : 0,
      missionTimeLeft: m && this.missionTimeLeft >= 0 ? Math.ceil(this.missionTimeLeft) : -1,
      missionDistance: step ? Math.round(Math.hypot(step.x - this.player.x, step.y - this.player.y) * 0.22) : 0,
      missionReward: m ? m.reward : 0,
      completedMissionIds: [...this.save.completedMissionIds],
      totalMissions: MISSIONS.length,
      lastMissionReward: this.lastMissionReward,
      lastMissionTitle: this.lastMissionTitle,
      lastMissionTimeBonus: this.lastMissionTimeBonus,
      toastText: this.toastText,
      toastTone: this.toastTone,
      muted: this.sound.isMuted(),
      hasSave: this.hasExistingSave && (this.save.completedMissionIds.length > 0 || this.save.cash !== 12000),
      nextMissionTitle: nextIdx < MISSIONS.length ? MISSIONS[nextIdx].title : 'Huru Mtaani',
      freeRoamMode: this.freeRoamMode,
      endReason: this.endReason,
      policeActiveCount,
      dayPhaseLabel: this.getDayPhaseInfo().label,
    });
  }
}
