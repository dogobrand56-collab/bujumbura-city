import React, { useRef, useState } from 'react';
import { Car, Volume2 } from 'lucide-react';
import type { TouchInput } from '../game/types';

interface TouchControlsProps {
  inVehicle: boolean;
  onInput: (patch: Partial<TouchInput>) => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({ inVehicle, onInput }) => {
  const padRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activeId = useRef<number | null>(null);

  const handlePadUpdate = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onInput({ moveX: dx / maxR, moveY: dy / maxR });
  };

  const resetPad = () => {
    activeId.current = null;
    setKnob({ x: 0, y: 0 });
    onInput({ moveX: 0, moveY: 0 });
  };

  return (
    <div className="md:hidden fixed inset-x-0 bottom-0 z-20 pointer-events-none flex items-end justify-between p-4 pb-5">
      {/* Left Joystick / Steer Pad */}
      <div
        ref={padRef}
        className="pointer-events-auto relative w-28 h-28 rounded-full bg-slate-950/55 border border-white/25 backdrop-blur-sm touch-none"
        onPointerDown={(e) => {
          activeId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          handlePadUpdate(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activeId.current === e.pointerId) handlePadUpdate(e.clientX, e.clientY);
        }}
        onPointerUp={resetPad}
        onPointerCancel={resetPad}
      >
        <div
          className="absolute top-1/2 left-1/2 w-12 h-12 -ml-6 -mt-6 rounded-full bg-amber-400/90 border border-slate-950/40 shadow-lg"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Right Action Buttons */}
      <div className="pointer-events-auto flex flex-col items-end gap-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onPointerDown={() => onInput({ enterExit: true })}
            className="w-12 h-12 rounded-xl bg-slate-950/75 border border-white/25 text-amber-400 flex items-center justify-center active:scale-95 transition-transform"
            aria-label={inVehicle ? 'Shuka garini' : 'Panda gari'}
          >
            <Car className="w-5 h-5" />
          </button>
          {inVehicle ? (
            <button
              type="button"
              onPointerDown={() => onInput({ horn: true })}
              className="w-12 h-12 rounded-xl bg-slate-950/75 border border-white/25 text-white flex items-center justify-center active:scale-95 transition-transform"
              aria-label="Honi"
            >
              <Volume2 className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onPointerDown={() => onInput({ action: true })}
              className="px-4 h-12 rounded-xl bg-amber-400 text-slate-950 font-display font-bold text-sm active:scale-95 transition-transform whitespace-nowrap"
            >
              Piga
            </button>
          )}
        </div>

        {inVehicle && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onPointerDown={() => onInput({ brake: true })}
              onPointerUp={() => onInput({ brake: false })}
              onPointerCancel={() => onInput({ brake: false })}
              className="px-4 h-14 rounded-xl bg-red-600/90 text-white font-display font-bold text-sm active:scale-95 transition-transform whitespace-nowrap"
            >
              Breki
            </button>
            <button
              type="button"
              onPointerDown={() => onInput({ drift: true })}
              onPointerUp={() => onInput({ drift: false })}
              onPointerCancel={() => onInput({ drift: false })}
              className="px-3.5 h-14 rounded-xl bg-slate-900/85 border border-white/25 text-white font-display font-bold text-xs active:scale-95 transition-transform whitespace-nowrap"
            >
              Drift
            </button>
            <button
              type="button"
              onPointerDown={() => onInput({ gas: true })}
              onPointerUp={() => onInput({ gas: false })}
              onPointerCancel={() => onInput({ gas: false })}
              className="px-5 h-14 rounded-xl bg-emerald-500 text-slate-950 font-display font-bold text-sm active:scale-95 transition-transform whitespace-nowrap"
            >
              Mwendo
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
