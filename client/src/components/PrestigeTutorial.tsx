import { useEffect } from "react";
import { useIdleGame } from "@/lib/stores/useIdleGame";
import { useMenu } from "@/lib/stores/useMenu";
import { getPrestigeRequirements } from "@/lib/balance";

/** Opens the prestige window by itself, once, the first time a player can use it. */
export function PrestigeTutorial() {
  const due = useIdleGame((s) => {
    if (s.prestigeTutorialShown || s.prestigeLevel > 0 || s._pendingOfflineEarnings > 0) return false;
    const { earnReq, levelReq, countReq } = getPrestigeRequirements(0);
    return s.totalEarned >= earnReq && s.timeMachineLevel >= levelReq && s.timeMachineCount >= countReq;
  });

  useEffect(() => {
    if (!due) return;
    const timer = setTimeout(() => {
      useIdleGame.getState().setPrestigeTutorialShown();
      useMenu.getState().setPrestigeOpen(true);
    }, 1000);
    return () => clearTimeout(timer);
  }, [due]);

  return null;
}
