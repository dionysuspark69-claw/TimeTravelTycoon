import { useEffect } from "react";
import { useAuth } from "../stores/useAuth";
import { useSaveState } from "../stores/useSaveState";

const AUTOSAVE_MS = 15_000;

// Returns true if the browser has a persisted game save in localStorage.
// Checked synchronously so we can decide before the first render.
export function hasLocalSave(): boolean {
  try {
    const raw = localStorage.getItem("chronotransit-idle-game");
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    // A real save has a numeric timeMachineLevel stored under .state
    return typeof parsed?.state?.timeMachineLevel === "number";
  } catch {
    return false;
  }
}

// active is false once another tab has taken over the game.
export function useGameSave(active: boolean) {
  const userId = useAuth((s) => s.user?.id);

  useEffect(() => {
    if (!active || userId === undefined) return;
    // The first tick syncs with the account; saving only starts once that has
    // succeeded, so an outage can never lead to uploading over unseen progress.
    const tick = () => {
      const { synced, sync, saveGame } = useSaveState.getState();
      void (synced ? saveGame() : sync(userId));
    };
    tick();
    const interval = setInterval(tick, AUTOSAVE_MS);

    // On return, this also notices progress made on another device meanwhile.
    const onVisibility = () => {
      if (!document.hidden) tick();
      else if (useSaveState.getState().synced) void useSaveState.getState().saveGame({ leaving: true });
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [active, userId]);
}
