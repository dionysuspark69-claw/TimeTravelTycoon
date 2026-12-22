import { useState, useRef, useCallback, useEffect } from "react";
import { useIdleGame } from "@/lib/stores/useIdleGame";
import { useChronoMeter } from "@/lib/stores/useChronoMeter";
import { useLivingScene } from "@/lib/stores/useLiving";
import { formatChronoValue } from "@/lib/utils";

const DRAIN_RATE_MS = 100;
const DRAIN_PER_TICK = 1.2; // ~12s to empty
const REFILL_AMOUNT = 100;

interface FloatingCoin {
  id: number;
  x: number;
  y: number;
  amount: number;
  color: string;
}

function getBarColor(pct: number) {
  if (pct > 60) return { bar: "#22d3ee", glow: "shadow-cyan-500/60", label: "text-cyan-300", border: "border-cyan-400/60" };
  if (pct > 30) return { bar: "#facc15", glow: "shadow-yellow-500/60", label: "text-yellow-300", border: "border-yellow-400/60" };
  return { bar: "#ef4444", glow: "shadow-red-500/60", label: "text-red-300", border: "border-red-400/60" };
}

export function ComboClick() {
  const [bar, setBar] = useState(100);
  const [floaters, setFloaters] = useState<FloatingCoin[]>([]);
  const [hintDismissed, setHintDismissed] = useState(() =>
    !!localStorage.getItem("chronotransit_click_hint_dismissed")
  );
  const tutorialShown = useIdleGame((s) => s.tutorialShown);
  const dismissHint = useCallback(() => {
    localStorage.setItem("chronotransit_click_hint_dismissed", "1");
    setHintDismissed(true);
  }, []);
  const floaterIdRef = useRef(0);
  const barRef = useRef(100);
  const drainRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastClickRef = useRef(0);

  const setBarPct = useChronoMeter(s => s.setBarPct);

  useEffect(() => {
    drainRef.current = setInterval(() => {
      if (document.hidden) return; // don't drain the meter in a backgrounded tab
      barRef.current = Math.max(0, barRef.current - DRAIN_PER_TICK);
      const rounded = Math.round(barRef.current);
      setBar(rounded);
      setBarPct(rounded);
    }, DRAIN_RATE_MS);
    return () => { if (drainRef.current) clearInterval(drainRef.current); };
  }, [setBarPct]);

  const handleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const now = Date.now();
    if (now - lastClickRef.current < 500) return;
    lastClickRef.current = now;
    dismissHint(); // they've got the idea
    const prevPct = barRef.current;
    barRef.current = REFILL_AMOUNT;
    setBar(REFILL_AMOUNT);
    setBarPct(REFILL_AMOUNT);

    const game = useIdleGame.getState();
    const multiplier = prevPct > 60 ? 8 : prevPct > 30 ? 5 : 3;
    // The income share keeps tapping worthwhile once upgrades dwarf the fare.
    const reward = Math.floor((game.getCurrentFare() * game.timeMachineCount + game.getSteadyIncome() * 0.04) * multiplier);
    game.addChronocoins(reward);
    useChronoMeter.getState().countTap();

    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    floaterIdRef.current++;
    const fid = floaterIdRef.current;
    const col = getBarColor(prevPct);
    setFloaters(f => [...f, { id: fid, x, y, amount: reward, color: col.label }]);
    setTimeout(() => setFloaters(f => f.filter(fl => fl.id !== fid)), 900);
  }, [setBarPct, dismissHint]);

  const living = useLivingScene();
  const colors = getBarColor(bar);
  const isEmpty = bar === 0;

  return (
    // Outer wrapper: pointer-events-none so it never blocks UI
    <div className="absolute inset-0 z-10 pointer-events-none select-none">

      {/* Click zone: starts well below top UI bar to avoid blocking Settings/buttons */}
      <div
        className="absolute left-0 right-0 bottom-0 cursor-default pointer-events-auto"
        style={{ top: "120px" }}
        onClick={handleClick}
      >
        {/* Onboarding hint */}
        {tutorialShown && !hintDismissed && (
          <div className="absolute top-2 md:top-8 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 bg-black/80 rounded-full px-3 py-1 shadow-lg pointer-events-auto whitespace-nowrap">
            <span className="text-sm">👆</span>
            <span className="text-white text-sm font-semibold">Tap the scene for extra coins!</span>
            <button
              aria-label="Dismiss tip"
              onClick={(e) => {
                e.stopPropagation();
                dismissHint();
              }}
              className="text-white text-sm ml-1 p-1 pointer-events-auto"
            >✕</button>
          </div>
        )}

        {/* Floating coin labels */}
        {floaters.map(f => (
          <div
            key={f.id}
            className={`absolute pointer-events-none font-bold text-sm ${f.color}`}
            style={{
              left: `${f.x}%`,
              top: `${f.y}%`,
              transform: "translate(-50%, -50%)",
              animation: "floatUp 0.9s ease-out forwards",
            }}
          >
            +{formatChronoValue(f.amount)}
          </div>
        ))}


      </div>{/* end click zone */}

      {/* Chrono Meter bar -- outside click zone, always visible, pointer-events-none */}
      {living ? (
        <div className="living-glass absolute bottom-8 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5 rounded-full px-3.5 h-8 text-xs whitespace-nowrap">
          <span className="font-semibold">{bar > 60 ? "+50% income" : bar > 30 ? "+20% income" : "Tap to boost"}</span>
          <span className="block w-16 h-1 rounded-full bg-white/25 overflow-hidden" role="meter" aria-label="Chrono meter" aria-valuenow={bar} aria-valuemin={0} aria-valuemax={100}>
            <span className="block h-full rounded-full bg-[#ffc65e]" style={{ width: `${bar}%` }} />
          </span>
        </div>
      ) : <div className="absolute bottom-2 md:bottom-8 left-3 right-3 z-20">
        <div className="flex items-center gap-2 mb-1">
          <span className={`text-xs font-bold [text-shadow:0_1px_3px_#000] ${colors.label}`}>⚡ CHRONO METER</span>
          <span className={`text-xs font-bold ml-auto [text-shadow:0_1px_3px_#000] ${colors.label}`}>{bar}%</span>

        </div>
        <div className={`w-full h-4 bg-gray-900 rounded-full border ${colors.border} overflow-hidden shadow-lg ${colors.glow}`}>
          <div
            className="h-full rounded-full relative overflow-hidden"
            style={{
              width: `${bar}%`,
              backgroundColor: colors.bar,
              boxShadow: `0 0 8px ${colors.bar}`,
              transition: bar === 100 ? "width 0.15s ease-out" : undefined,
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-pulse" />
          </div>
        </div>
        <div className="flex justify-between mt-0.5">
          <span className="text-gray-100 text-xs [text-shadow:0_1px_3px_#000]">passive boost: {bar > 60 ? "+50%" : bar > 30 ? "+20%" : "none"}</span>
          <span className="text-gray-100 text-xs [text-shadow:0_1px_3px_#000]">tap to recharge</span>
        </div>
      </div>}

    </div>
  );
}



