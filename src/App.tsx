import React, { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { BujumburaEngine } from './game/engine';
import { MISSIONS } from './game/missions';
import type { HudSnapshot } from './game/types';
import { TouchControls } from './components/TouchControls';

const COVER_IMAGE_URL = '/src/assets/images/bujumbura_city_cover_1797428897921.jpg';

const INITIAL_HUD: HudSnapshot = {
  mode: 'TITLE_MENU',
  cash: 12000,
  bestCash: 12000,
  hp: 100,
  maxHp: 100,
  wanted: 0,
  wantedCooldownRatio: 0,
  wantedEscaping: false,
  bustProgress: 0,
  district: "Place de l'Indépendance",
  inVehicle: false,
  vehicleLabel: '',
  vehicleHp: 0,
  vehicleMaxHp: 100,
  speedKmh: 0,
  nitro: 100,
  nearVehicleLabel: null,
  nearGarageCost: null,
  canAffordGarage: false,
  missionActive: false,
  missionId: 0,
  missionTitle: '',
  missionStepLabel: '',
  missionStepIndex: 0,
  missionStepTotal: 0,
  missionTimeLeft: -1,
  missionDistance: 0,
  missionReward: 0,
  completedMissionIds: [],
  totalMissions: MISSIONS.length,
  lastMissionReward: 0,
  lastMissionTitle: '',
  lastMissionTimeBonus: 0,
  toastText: null,
  toastTone: 'gold',
  muted: false,
  hasSave: false,
  nextMissionTitle: MISSIONS[0].title,
  freeRoamMode: false,
  endReason: '',
  policeActiveCount: 0,
  dayPhaseLabel: 'Mchana',
};

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BujumburaEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [coverFailed, setCoverFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new BujumburaEngine(canvas, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;
    if (minimapRef.current) engine.setMinimapCanvas(minimapRef.current);
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.setMinimapCanvas(minimapRef.current);
    }
  }, [hud.mode]);

  const engine = engineRef.current;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0E171D] text-slate-50">
      {/* Live 60fps Open-World Bujumbura Canvas */}
      <canvas ref={canvasRef} className="block w-full h-full cursor-crosshair" />

      {/* ================= TITLE MENU ================= */}
      {hud.mode === 'TITLE_MENU' && (
        <div className="fixed inset-0 z-30 flex flex-col justify-between">
          {/* Illustrated Bujumbura golden-hour cover with measured contrast scrim */}
          {!coverFailed ? (
            <img
              src={COVER_IMAGE_URL}
              alt="Bujumbura City wakati wa machweo karibu na Ziwa Tanganyika"
              referrerPolicy="no-referrer"
              onError={() => setCoverFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#0B3C4D] via-[#134E5E] to-[#B45309]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#091318]/92 via-[#091318]/62 to-[#091318]/28" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#091318]/90 via-transparent to-[#091318]/45" />

          {/* Top minimal utility bar */}
          <div className="relative z-10 flex items-center justify-between px-6 sm:px-10 pt-6">
            <div className="text-sm font-medium text-amber-200/90 tracking-wide">
              Ziwa Tanganyika · Burundi
            </div>
            <button
              type="button"
              onClick={() => engine?.toggleMute()}
              className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-100 bg-slate-950/60 hover:bg-slate-900/80 border border-white/20 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={hud.muted ? 'Washa sauti' : 'Zima sauti'}
            >
              {hud.muted ? <VolumeX className="w-4 h-4 text-slate-300" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
              <span>{hud.muted ? 'Sauti Imezimwa' : 'Sauti Imewaka'}</span>
            </button>
          </div>

          {/* Center-Left Editorial Title Lockup */}
          <div className="relative z-10 px-6 sm:px-12 pb-10 sm:pb-14 max-w-2xl">
            <p className="text-sm font-medium text-amber-400 mb-3">
              Centre-Ville · Plage Saga · Soko Kuu · Rohero · Port
            </p>
            <h1 className="font-display text-5xl sm:text-7xl font-black tracking-tight text-white leading-[0.98] [text-wrap:balance]">
              Bujumbura City
            </h1>
            <p className="mt-4 text-base sm:text-lg text-slate-200/95 leading-relaxed max-w-xl">
              Tembea mtaani, panda gari, maliza misheni na uepuke polisi. Game ya kwanza ya Bujumbura kama GTA.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {hud.hasSave ? (
                <>
                  <button
                    type="button"
                    onClick={() => engine?.continueGame()}
                    className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-base rounded-lg shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    <span>Endelea</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => engine?.startNewGame()}
                    className="inline-flex items-center gap-2 px-5 py-3.5 bg-slate-950/70 hover:bg-slate-900/90 text-white border border-white/25 font-display font-bold text-base rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Mchezo Mpya</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => engine?.startNewGame()}
                  className="inline-flex items-center gap-2.5 px-8 py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-base rounded-lg shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>Anza Mchezo</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => engine?.startFreeRoam()}
                className="inline-flex items-center gap-2 px-5 py-3.5 bg-transparent hover:bg-white/10 text-slate-100 border border-white/25 font-display font-semibold text-base rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Huru Mtaani</span>
              </button>
            </div>

            {hud.hasSave && (
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-300 font-mono-nums">
                <span>Salio: {hud.cash.toLocaleString()} BIF</span>
                <span aria-hidden="true">·</span>
                <span>
                  Misheni: {hud.completedMissionIds.length}/{hud.totalMissions}
                </span>
                <span aria-hidden="true">·</span>
                <span>Rekodi: {hud.bestCash.toLocaleString()} BIF</span>
              </div>
            )}

            {/* Quiet unboxed controls legend */}
            <div className="mt-8 pt-5 border-t border-white/15 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
              <span><strong className="text-white font-semibold">WASD</strong> Tembea / Endesha</span>
              <span aria-hidden="true">·</span>
              <span><strong className="text-white font-semibold">E</strong> Panda / Shuka Gari</span>
              <span aria-hidden="true">·</span>
              <span><strong className="text-white font-semibold">Space</strong> Drift / Breki</span>
              <span aria-hidden="true">·</span>
              <span><strong className="text-white font-semibold">Shift</strong> Nitro / Kimbia</span>
              <span aria-hidden="true">·</span>
              <span><strong className="text-white font-semibold">H</strong> Honi</span>
              <span aria-hidden="true">·</span>
              <span><strong className="text-white font-semibold">F</strong> Piga</span>
            </div>
          </div>
        </div>
      )}

      {/* ================= ACTIVE GAME HUD ================= */}
      {hud.mode === 'PLAYING' && (
        <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3.5 sm:p-5">
          {/* Top Row: Radar Minimap | Active Mission | Stats & Controls */}
          <div className="flex items-start justify-between gap-4">
            {/* Top-Left: Circular GTA Radar Minimap + District */}
            <div className="flex flex-col items-start gap-2">
              <div className="relative w-[118px] h-[118px] sm:w-[144px] sm:h-[144px] rounded-full shadow-2xl">
                <canvas
                  ref={minimapRef}
                  width={144}
                  height={144}
                  className="w-full h-full rounded-full block bg-[#0E171D]"
                />
              </div>
              <div className="px-2.5 py-1 rounded bg-slate-950/75 text-[11px] sm:text-xs font-medium text-slate-100 whitespace-nowrap">
                {hud.district}
                <span className="text-slate-400"> · {hud.dayPhaseLabel}</span>
              </div>
            </div>

            {/* Top-Center: Active Mission Objective */}
            {hud.missionActive ? (
              <div className="hidden sm:flex flex-col items-center text-center max-w-md px-5 py-2.5 rounded-lg bg-slate-950/80 border border-amber-400/35 shadow-lg">
                <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold">
                  <span>Misheni {hud.missionId} · {hud.missionTitle}</span>
                  {hud.missionTimeLeft >= 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className={`font-mono-nums ${hud.missionTimeLeft <= 15 ? 'text-red-400' : 'text-white'}`}>
                        {formatTime(hud.missionTimeLeft)}
                      </span>
                    </>
                  )}
                </div>
                <div className="mt-0.5 text-sm font-medium text-white">
                  {hud.missionStepLabel}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-300 font-mono-nums">
                  Hatua {hud.missionStepIndex + 1}/{hud.missionStepTotal} · Umbali {hud.missionDistance}m · Zawadi {hud.missionReward.toLocaleString()} BIF
                </div>
              </div>
            ) : hud.toastText ? (
              <div
                className={`hidden sm:block px-5 py-2.5 rounded-lg bg-slate-950/85 border text-sm font-semibold shadow-lg ${
                  hud.toastTone === 'red'
                    ? 'border-red-500/60 text-red-200'
                    : hud.toastTone === 'emerald'
                      ? 'border-emerald-400/60 text-emerald-200'
                      : 'border-amber-400/50 text-amber-200'
                }`}
              >
                {hud.toastText}
              </div>
            ) : (
              <div />
            )}

            {/* Top-Right: Money, Health, Wanted Stars, Buttons */}
            <div className="flex flex-col items-end gap-2">
              <div className="flex items-center gap-2">
                <div className="px-3.5 py-2 rounded-lg bg-slate-950/80 border border-white/15 text-right">
                  <div className="font-mono-nums text-base sm:text-lg font-bold text-amber-400 leading-none">
                    {hud.cash.toLocaleString()} BIF
                  </div>
                  <div className="mt-1.5 flex items-center justify-end gap-2">
                    <span className="text-[11px] font-mono-nums text-slate-200">
                      HP {hud.hp}/{hud.maxHp}
                    </span>
                    <div className="w-20 sm:w-24 h-2 rounded-sm bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-150 ${
                          hud.hp > 55 ? 'bg-emerald-500' : hud.hp > 25 ? 'bg-amber-400' : 'bg-red-500'
                        }`}
                        style={{ width: `${Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100))}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pointer-events-auto flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => engine?.toggleMute()}
                    className="w-9 h-9 rounded-lg bg-slate-950/80 hover:bg-slate-900 border border-white/15 flex items-center justify-center text-slate-100 cursor-pointer"
                    aria-label={hud.muted ? 'Washa sauti' : 'Zima sauti'}
                  >
                    {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => engine?.togglePause()}
                    className="w-9 h-9 rounded-lg bg-slate-950/80 hover:bg-slate-900 border border-white/15 flex items-center justify-center text-slate-100 cursor-pointer"
                    aria-label="Sitisha mchezo"
                  >
                    <Pause className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Wanted Stars */}
              {hud.wanted > 0 && (
                <div className="px-3 py-1.5 rounded-lg bg-slate-950/85 border border-red-500/45 flex flex-col items-end gap-1">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-4 h-4 ${
                          n <= hud.wanted
                            ? hud.wantedEscaping
                              ? 'text-blue-400 fill-blue-400 animate-pulse'
                              : 'text-red-400 fill-red-400'
                            : 'text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="text-[11px] font-medium text-slate-200 whitespace-nowrap">
                    {hud.wantedEscaping
                      ? 'Unakimbia polisi...'
                      : `Polisi wanakufuata (${hud.policeActiveCount})`}
                  </div>
                  {hud.wantedEscaping && (
                    <div className="w-28 h-1 rounded-sm bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-blue-400"
                        style={{ width: `${Math.round(hud.wantedCooldownRatio * 100)}%` }}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Bust Meter when police corner player */}
              {hud.bustProgress > 0.05 && (
                <div className="px-3 py-2 rounded-lg bg-red-950/90 border border-red-500 text-right">
                  <div className="text-xs font-display font-bold text-red-200">
                    Unakamatwa! Kimbia!
                  </div>
                  <div className="mt-1 w-32 h-2 bg-red-950 rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-red-400"
                      style={{ width: `${Math.round(hud.bustProgress * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Garage Prompt */}
              {hud.nearGarageCost !== null && (
                <button
                  type="button"
                  onClick={() => engine?.triggerGarageSpray()}
                  className="pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-display font-bold text-xs shadow-lg cursor-pointer whitespace-nowrap"
                >
                  <Wrench className="w-4 h-4" />
                  <span>Paka Rangi · {hud.nearGarageCost.toLocaleString()} BIF (R)</span>
                </button>
              )}
            </div>
          </div>

          {/* Mobile Compact Mission Bar */}
          {hud.missionActive && (
            <div className="sm:hidden self-center mt-2 mb-auto px-3 py-1.5 rounded bg-slate-950/85 border border-amber-400/40 text-center max-w-[92vw]">
              <div className="text-xs font-semibold text-amber-300 truncate">
                {hud.missionStepLabel}
              </div>
              <div className="text-[10px] font-mono-nums text-slate-300">
                {hud.missionDistance}m
                {hud.missionTimeLeft >= 0 ? ` · ${formatTime(hud.missionTimeLeft)}` : ''}
              </div>
            </div>
          )}

          {/* Toast on top-center when mission active */}
          {hud.toastText && hud.missionActive && (
            <div
              className={`hidden sm:block fixed top-24 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded bg-slate-950/90 border text-xs font-semibold shadow-lg ${
                hud.toastTone === 'red'
                  ? 'border-red-500/60 text-red-200'
                  : hud.toastTone === 'emerald'
                    ? 'border-emerald-400/60 text-emerald-200'
                    : 'border-amber-400/50 text-amber-200'
              }`}
            >
              {hud.toastText}
            </div>
          )}

          {/* Bottom Row: Desktop Speedometer / On-foot controls */}
          <div className="hidden md:flex items-end justify-between">
            <div className="px-3 py-1.5 rounded bg-slate-950/70 text-xs text-slate-200 flex items-center gap-3">
              {hud.inVehicle ? (
                <>
                  <span><strong className="text-white">E</strong> Shuka</span>
                  <span aria-hidden="true">·</span>
                  <span><strong className="text-white">Space</strong> Drift</span>
                  <span aria-hidden="true">·</span>
                  <span><strong className="text-white">Shift</strong> Nitro</span>
                  <span aria-hidden="true">·</span>
                  <span><strong className="text-white">H</strong> Honi</span>
                </>
              ) : (
                <>
                  <span><strong className="text-white">WASD</strong> Tembea</span>
                  <span aria-hidden="true">·</span>
                  <span><strong className="text-white">Shift</strong> Kimbia</span>
                  <span aria-hidden="true">·</span>
                  <span><strong className="text-white">F</strong> Piga</span>
                  {hud.nearVehicleLabel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-300 font-semibold">
                        E · Panda {hud.nearVehicleLabel}
                      </span>
                    </>
                  )}
                </>
              )}
            </div>

            {hud.inVehicle && (
              <div className="px-4 py-3 rounded-lg bg-slate-950/85 border border-white/15 min-w-[205px]">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-xs font-medium text-slate-300 truncate">{hud.vehicleLabel}</span>
                  <span className="font-mono-nums text-2xl font-bold text-white leading-none">
                    {hud.speedKmh} <span className="text-xs font-normal text-slate-400">km/h</span>
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-2 text-[11px] text-slate-300">
                  <span className="w-10">Gari</span>
                  <div className="flex-1 h-1.5 bg-slate-800 rounded-sm overflow-hidden">
                    <div
                      className={`h-full ${
                        hud.vehicleHp / hud.vehicleMaxHp > 0.5
                          ? 'bg-emerald-500'
                          : hud.vehicleHp / hud.vehicleMaxHp > 0.25
                            ? 'bg-amber-400'
                            : 'bg-red-500'
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, (hud.vehicleHp / hud.vehicleMaxHp) * 100))}%` }}
                    />
                  </div>
                </div>
                <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-300">
                  <span className="w-10">Nitro</span>
                  <div className="flex-1 h-1.5 bg-slate-800 rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-sky-400"
                      style={{ width: `${hud.nitro}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Touch Controls */}
          <TouchControls
            inVehicle={hud.inVehicle}
            onInput={(patch) => engine?.setTouchInput(patch)}
          />
        </div>
      )}

      {/* ================= PAUSE OVERLAY ================= */}
      {hud.mode === 'PAUSED' && (
        <div className="fixed inset-0 z-30 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#101B22] border border-white/15 p-6 sm:p-7 shadow-2xl">
            <h2 className="font-display text-3xl font-extrabold text-white">Mchezo Umesitishwa</h2>
            <p className="mt-1 text-sm text-slate-300 font-mono-nums">
              {hud.district} · {hud.cash.toLocaleString()} BIF
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engine?.togglePause()}
                className="w-full py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold rounded-lg transition-colors cursor-pointer"
              >
                Endelea Kucheza
              </button>
              <button
                type="button"
                onClick={() => engine?.startFreeRoam()}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-display font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Huru Mtaani (Bila Misheni)
              </button>
            </div>

            {/* Mission Select */}
            <div className="mt-6 pt-5 border-t border-white/10">
              <div className="text-xs font-medium text-slate-400 mb-2.5">
                Chagua Misheni ({hud.completedMissionIds.length}/{hud.totalMissions} zimekamilika)
              </div>
              <div className="flex flex-col gap-1.5">
                {MISSIONS.map((m, idx) => {
                  const done = hud.completedMissionIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => engine?.replayMissionByIndex(idx)}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-900/70 hover:bg-slate-800 text-left text-xs transition-colors cursor-pointer"
                    >
                      <span className="text-slate-100 font-medium truncate">
                        {m.id}. {m.title}
                      </span>
                      <span className={`font-mono-nums shrink-0 ml-2 ${done ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {done ? 'Imekamilika' : `${m.reward.toLocaleString()} BIF`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => engine?.returnToTitle()}
                className="text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                Rudi Ukurasa wa Mwanzo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MISSION COMPLETE ================= */}
      {hud.mode === 'MISSION_COMPLETE' && (
        <div className="fixed inset-0 z-30 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#101B22] border border-amber-400/40 p-7 text-center shadow-2xl">
            <p className="text-sm font-medium text-emerald-400">Umefanikiwa</p>
            <h2 className="mt-1 font-display text-4xl font-black text-white">
              Misheni Imekamilika
            </h2>
            <p className="mt-1 text-base text-slate-300">{hud.lastMissionTitle}</p>

            <div className="mt-6 py-4 border-y border-white/10 flex items-center justify-center gap-6 font-mono-nums text-sm">
              <div>
                <div className="text-slate-400 text-xs">Zawadi</div>
                <div className="text-amber-400 font-bold text-lg">
                  +{hud.lastMissionReward.toLocaleString()} BIF
                </div>
              </div>
              {hud.lastMissionTimeBonus > 0 && (
                <div>
                  <div className="text-slate-400 text-xs">Bonasi ya Muda</div>
                  <div className="text-emerald-400 font-bold text-lg">
                    +{hud.lastMissionTimeBonus.toLocaleString()} BIF
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engine?.launchNextMission()}
                className="w-full py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-base rounded-lg transition-colors cursor-pointer"
              >
                {hud.nextMissionTitle === 'Huru Mtaani'
                  ? 'Endelea Huru Mtaani'
                  : `Misheni Ijayo: ${hud.nextMissionTitle}`}
              </button>
              <button
                type="button"
                onClick={() => engine?.startFreeRoam()}
                className="w-full py-2.5 text-slate-300 hover:text-white text-sm font-medium cursor-pointer"
              >
                Tembea Huru Mtaani
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= BUSTED / WASTED ================= */}
      {(hud.mode === 'BUSTED' || hud.mode === 'WASTED') && (
        <div className="fixed inset-0 z-30 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#161215] border border-red-500/45 p-7 text-center shadow-2xl">
            <h2 className="font-display text-5xl font-black text-red-500">
              {hud.mode === 'BUSTED' ? 'Umekamatwa!' : 'Umeumia!'}
            </h2>
            <p className="mt-3 text-base text-slate-200">{hud.endReason}</p>
            <p className="mt-2 text-xs text-slate-400 font-mono-nums">
              Salio la sasa: {hud.cash.toLocaleString()} BIF
            </p>

            <div className="mt-7 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engine?.respawnAfterFail()}
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-extrabold text-base rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Jaribu Tena</span>
              </button>
              <button
                type="button"
                onClick={() => engine?.returnToTitle()}
                className="w-full py-2.5 text-slate-400 hover:text-white text-sm font-medium cursor-pointer"
              >
                Rudi Ukurasa wa Mwanzo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
