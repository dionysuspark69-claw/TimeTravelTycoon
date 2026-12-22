import { useIdleGame } from "./stores/useIdleGame";
import { useManagers } from "./stores/useManagers";
import { useAchievements } from "./stores/useAchievements";
import { useArtifacts } from "./stores/useArtifacts";
import { resetMissionBaseline, useMissions } from "./stores/useMissions";
import { usePrestigePerks } from "./stores/usePrestigePerks";
import { useManagerPerks } from "./stores/useManagerPerks";
import { useDailyReward } from "./stores/useDailyReward";

// The copy of the game kept in this browser, and which account it belongs to.
// Without an owner, the next person to sign in on a shared computer would
// inherit (and upload) the previous player's progress.

const OWNER_KEY = "chronotransit-owner";
const stashKey = (owner: number) => `chronotransit-stash-${owner}`;

const PROGRESS_STORES: any[] = [
  useIdleGame, useManagers, useAchievements, useArtifacts,
  useMissions, usePrestigePerks, useManagerPerks, useDailyReward,
];
const storageName = (store: any): string => store.persist.getOptions().name;

// null: a guest save, or one made before owners were recorded.
export function getLocalOwner(): number | null {
  try {
    const id = Number(localStorage.getItem(OWNER_KEY));
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

export function setLocalOwner(userId: number) {
  try {
    localStorage.setItem(OWNER_KEY, String(userId));
  } catch { /* storage unavailable: the game still runs from memory */ }
}

export function resetLocalProgress() {
  for (const store of PROGRESS_STORES) store.setState(store.getInitialState(), true);
  resetMissionBaseline();
  // The initial state's clock dates from page load.
  useIdleGame.setState({ lastPlayTime: Date.now(), lastUpdateTime: Date.now() });
  try {
    localStorage.removeItem(OWNER_KEY);
  } catch { /* ignore */ }
}

function readRaw(): Record<string, string> {
  const raw: Record<string, string> = {};
  for (const store of PROGRESS_STORES) {
    const value = localStorage.getItem(storageName(store));
    if (value) raw[storageName(store)] = value;
  }
  return raw;
}

// Makes this browser's save belong to userId. Another account's progress is set
// aside rather than thrown away: they may have kept playing after their sign-in
// expired, and it comes back when they next sign in here.
export async function claimLocalSave(userId: number) {
  const owner = getLocalOwner();
  if (owner === userId) return;
  if (owner !== null) {
    try {
      localStorage.setItem(stashKey(owner), JSON.stringify(readRaw()));
    } catch { /* out of space: their account still has its own last save */ }
    resetLocalProgress();
    try {
      const stash = localStorage.getItem(stashKey(userId));
      if (stash) {
        for (const [key, value] of Object.entries(JSON.parse(stash))) localStorage.setItem(key, value as string);
        for (const store of PROGRESS_STORES) await store.persist.rehydrate();
        resetMissionBaseline();
        useIdleGame.getState().calculateOfflineEarnings();
        localStorage.removeItem(stashKey(userId));
      }
    } catch { /* unreadable stash: fall back to the account's save */ }
  }
  setLocalOwner(userId);
}

export function downloadLocalSave() {
  const blob = new Blob([JSON.stringify(readRaw(), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "chronotransit-save.json";
  a.click();
  URL.revokeObjectURL(url);
}
