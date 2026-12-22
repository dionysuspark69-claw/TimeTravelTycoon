import { useEffect, useState } from "react";
import { useIdleGame, TIME_PERIODS } from "@/lib/stores/useIdleGame";

const ERA_ICONS: Record<string, string> = {
  dinosaur:    "🦕",
  egypt:       "🏺",
  rome:        "🏛️",
  medieval:    "⚔️",
  viking:      "🪓",
  renaissance: "🎨",
  industrial:  "⚙️",
  wildwest:    "🤠",
  roaring20s:  "🎷",
  spaceage:    "🚀",
  future:      "🌆",
  cyberpunk:   "🤖",
  atlantis:    "🌊",
  prehistoric: "🌋",
  mooncolony:  "🌕",
  aiutopia:    "💡",
  mars:        "🔴",
  timeorigin:  "⏳",
  quantum:     "⚛️",
  paradise:    "🌴",
  timeloop:    "🔄",
  multiversal: "🌌",
  temporal:    "✨",
};

export function EraDisplay() {
  const currentDestination = useIdleGame(s => s.currentDestination);
  const [displayedDest, setDisplayedDest] = useState(currentDestination);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (currentDestination === displayedDest) return;
    // Fade out, swap, fade in
    setVisible(false);
    const t = setTimeout(() => {
      setDisplayedDest(currentDestination);
      setVisible(true);
    }, 350);
    return () => clearTimeout(t);
  }, [currentDestination]);

  const dest = TIME_PERIODS.find(d => d.id === displayedDest);
  if (!dest) return null;

  const icon = ERA_ICONS[dest.id] || "🕰️";

  return (
    <div
      className={`
        era-card hidden md:block sideways:hidden absolute top-[calc(env(safe-area-inset-top,0px)+0.75rem)] right-[8.75rem] z-10
        pointer-events-none select-none
        transition-all duration-300 ease-in-out
        w-max max-w-[90vw]
        ${visible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2"}
      `}
    >
      {/* Desktop: full card */}
      <div
        className={`
          hidden md:flex items-center gap-3 px-4 py-2.5 rounded-2xl
          hud-badge
        `}
      >
        <div className="w-1 h-10 rounded-full shrink-0" style={{ backgroundColor: dest.color }} />
        <span className="text-3xl leading-none">{icon}</span>
        <div className="flex flex-col min-w-0">
          <span className="font-display text-xl leading-tight truncate text-white">{dest.name}</span>
          <span className="text-xs text-gray-200 leading-tight">{dest.era}</span>
        </div>
        <div className="flex flex-col gap-0.5 ml-1 shrink-0">
          {dest.speedModifier !== 1.0 && (
            <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-full ${dest.speedModifier > 1 ? "bg-green-500/20 text-green-300" : "bg-red-500/20 text-red-300"}`}>
              ⚡{dest.speedModifier > 1 ? "+" : ""}{((dest.speedModifier - 1) * 100).toFixed(0)}%
            </span>
          )}
          {dest.revenueModifier !== 1.0 && (
            <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-full ${dest.revenueModifier > 1 ? "bg-yellow-500/20 text-yellow-300" : "bg-red-500/20 text-red-300"}`}>
              💰{dest.revenueModifier > 1 ? "+" : ""}{((dest.revenueModifier - 1) * 100).toFixed(0)}%
            </span>
          )}
          {dest.customerGenModifier !== 1.0 && (
            <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-full ${dest.customerGenModifier > 1 ? "bg-blue-500/20 text-blue-300" : "bg-red-500/20 text-red-300"}`}>
              👥{dest.customerGenModifier > 1 ? "+" : ""}{((dest.customerGenModifier - 1) * 100).toFixed(0)}%
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
