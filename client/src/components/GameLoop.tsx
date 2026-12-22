import { useEffect } from "react";
import { useIdleGame } from "@/lib/stores/useIdleGame";
import { useManagers } from "@/lib/stores/useManagers";
import { useMissions } from "@/lib/stores/useMissions";
import { useEvents } from "@/lib/stores/useEvents";
import { useAdBoosts } from "@/lib/stores/useAdBoosts";

// Income is worked out from elapsed time, so ten steps a second pay the same as
// sixty and leave a phone mostly idle.
const STEP_MS = 100;
const MISSION_CHECK_MS = 250;

export function GameLoop() {
  // Reads everything through getState() and never subscribes, so the loop starts
  // once and is not torn down when a save loads.
  useEffect(() => {
    useMissions.getState().initializeMissions();

    let lastTime = Date.now();
    let sinceMissionCheck = 0;

    const handleVisibilityChange = () => {
      if (document.hidden) return;
      // Time in the background counts as time away.
      useIdleGame.getState().calculateOfflineEarnings();
      lastTime = Date.now();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const gameLoop = () => {
      if (document.hidden) return;

      const currentTime = Date.now();
      // At most 1s, to avoid a jump after a stall; never negative if the clock is set back.
      const deltaTime = Math.min(Math.max(0, currentTime - lastTime), 1000);
      lastTime = currentTime;

      useManagers.getState().updatePerkTimers(deltaTime);
      useEvents.getState().update(deltaTime);
      useAdBoosts.getState().update(deltaTime);
      useIdleGame.getState().update(deltaTime);

      sinceMissionCheck += deltaTime;
      if (sinceMissionCheck >= MISSION_CHECK_MS) {
        sinceMissionCheck = 0;
        useMissions.getState().updateStreak();
        useMissions.getState().checkProgress();
      }
    };

    const interval = setInterval(gameLoop, STEP_MS);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  return null;
}
