import { useIdleGame } from "@/lib/stores/useIdleGame";
import { Button } from "./ui/button";
import { useAudio } from "@/lib/stores/useAudio";
import { Volume2, VolumeX, Trophy, User as UserIcon } from "lucide-react";
import { SettingsDialog } from "./SettingsDialog";
import { PrestigeDialog } from "./PrestigeDialog";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { useAdBoosts } from "@/lib/stores/useAdBoosts";
import { useLivingScene } from "@/lib/stores/useLiving";
import { useAuth } from "@/lib/stores/useAuth";
import { Coin } from "./Coin";
import { useState, useEffect } from "react";
import { formatChronoValue } from "@/lib/utils";

export function GameUI() {
  const {
    chronocoins,
    totalEarned,
    waitingCustomers,
    processingCustomers,
    totalCustomersServed,
    prestigeLevel,
    prestigePoints,
    coinsPerSecond,
  } = useIdleGame();

  const { isMuted, toggleMute } = useAudio();
  const isMobile = useIsMobile();
  const { activeBoosts } = useAdBoosts();
  const { isAuthenticated, user, loginWithGoogle } = useAuth();
  const living = useLivingScene();
  const [, setTick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const formatCps = (num: number) => {
    if (num < 1) return num.toFixed(2);
    if (num < 10) return num.toFixed(1);
    return formatChronoValue(num, 1);
  };

  const formatTime = (ms: number) => {
    const s = Math.ceil(ms / 1000);
    if (s < 60) return `${s}s`;
    return `${Math.floor(s / 60)}m ${s % 60}s`;
  };

  const boostTimer = (() => {
    if (activeBoosts.length === 0) return null;
    const now = Date.now();
    const best = activeBoosts.reduce((a, b) => (b.endsAt - now > a.endsAt - now ? b : a));
    const rem = best.endsAt - now;
    return rem > 0 ? rem : null;
  })();

  return (
    <>
      {/* Fixed settings - always on top right */}
      <div className="fixed top-2 right-2 sideways:right-[calc(48%+0.5rem)] z-50 pointer-events-auto flex gap-1 hud-controls" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
        <PrestigeDialog />
        {!isMobile && (
          <Button onClick={toggleMute} variant="outline" size="icon" className="hud-badge border-0 h-9 w-9">
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </Button>
        )}
        <SettingsDialog />
      </div>

      {/* Coin badge */}
      <div className="absolute top-2 left-2 md:top-3 md:left-3 z-20 pointer-events-none max-w-[calc(100%-8.5rem)] sideways:max-w-none" style={{ marginTop: 'env(safe-area-inset-top, 0px)' }}>
        <div className="hud-badge pointer-events-auto px-3 py-2">
          <div className="flex items-center gap-2 whitespace-nowrap">
            <Coin className="w-6 h-6 md:w-8 md:h-8" />
            <span className="font-display text-2xl md:text-4xl leading-none tabular-nums">{formatChronoValue(chronocoins)}</span>
            {coinsPerSecond > 0 && (
              <span className="font-display text-sm md:text-lg text-[#ffe08a]">+{formatCps(coinsPerSecond)}/s</span>
            )}
            {prestigeLevel > 0 && (
              <span className="text-[#ffe08a] text-xs font-bold flex items-center gap-0.5">
                <Trophy className="w-3 h-3" />P{prestigeLevel}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 mt-1 text-xs text-gray-200">
            {!living && <span>Waiting <b className="text-white">{Math.floor(waitingCustomers)}</b></span>}
            {!living && <span>On trip <b className="text-white">{processingCustomers}</b></span>}
            <span className={living ? "hidden" : "hidden sm:inline"}>Served <b className="text-white">{formatChronoValue(totalCustomersServed)}</b></span>
            {boostTimer && <span className="text-[#ffe08a]">Boost {formatTime(boostTimer)}</span>}
            {/* Signed-in-as: shows the active account, or prompts sign-in as a guest. */}
            {isAuthenticated ? !living && (
              <span className="flex items-center gap-1" title={`Signed in as ${user?.username}`}>
                <UserIcon className="w-3 h-3" />
                <span className="max-w-[90px] truncate">{user?.username}</span>
              </span>
            ) : (
              <button type="button" onClick={() => loginWithGoogle()} className="flex items-center gap-1 underline underline-offset-2 hover:text-white" title="Sign in to save your progress">
                <UserIcon className="w-3 h-3" />
                Sign in
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
