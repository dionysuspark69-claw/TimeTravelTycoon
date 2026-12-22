import { create } from "zustand";
import { toast } from "sonner";
import { TIME_PERIODS, useIdleGame } from "./useIdleGame";
import { useManagers } from "./useManagers";
import { useAchievements } from "./useAchievements";
import { useArtifacts } from "./useArtifacts";
import { resetMissionBaseline, useMissions } from "./useMissions";
import { usePrestigePerks } from "./usePrestigePerks";
import { useManagerPerks } from "./useManagerPerks";
import { claimLocalSave } from "../localSave";
import { saveDebugLog, getSaveDebugLog, downloadSaveDebugLog } from "../logging/logger";
import { validateAndSanitizeGameState, validateAndSanitizeProfileState } from "../savevalidation";

const REQUEST_TIMEOUT_MS = 8000;
// Browsers reject keepalive requests with a larger body.
const KEEPALIVE_LIMIT_BYTES = 60_000;

let saveErrorToastShown = false;
let inFlight: Promise<boolean> | null = null;

interface SaveState {
  isSaving: boolean;
  lastSaved: Date | null;
  // True once the account's save has been read (or confirmed not to exist).
  synced: boolean;
  // The server revision this browser's progress is based on.
  revision: number;
  // Reconciles this browser with the account. Safe to call again after a failure.
  sync: (userId: number) => Promise<void>;
  // Resolves to true only if the server confirmed the save.
  saveGame: (options?: { leaving?: boolean }) => Promise<boolean>;
}

function collectGame() {
  const state = useIdleGame.getState();
  return {
    chronocoins: state.chronocoins,
    totalEarned: state.totalEarned,
    totalTripsCompleted: state.totalTripsCompleted,
    totalManagerUpgrades: state.totalManagerUpgrades,
    totalCustomersServed: state.totalCustomersServed,
    timeMachineLevel: state.timeMachineLevel,
    timeMachineCapacity: state.timeMachineCapacity,
    timeMachineSpeed: state.timeMachineSpeed,
    timeMachineCount: state.timeMachineCount,
    customerGenerationRate: state.customerGenerationRate,
    queueSize: state.queueSize,
    boardingSpeed: state.boardingSpeed,
    vipChance: state.vipChance,
    turnaroundTime: state.turnaroundTime,
    artifactScanner: state.artifactScanner,
    offlineInfra: state.offlineInfra,
    autoDispatch: state.autoDispatch,
    eraExpertise: state.eraExpertise,
    waitingCustomers: state.waitingCustomers,
    processingCustomers: state.processingCustomers,
    nextCustomerId: state.nextCustomerId,
    unlockedDestinations: state.unlockedDestinations,
    currentDestination: state.currentDestination,
    prestigeLevel: state.prestigeLevel,
    prestigePoints: state.prestigePoints,
    tutorialShown: state.tutorialShown,
    lastPlayTime: state.lastPlayTime,
    coinsPerSecond: state.coinsPerSecond,
  };
}

function collectProfile() {
  const managers = useManagers.getState();
  const achievements = useAchievements.getState();
  const artifacts = useArtifacts.getState();
  const missions = useMissions.getState();
  const prestigePerks = usePrestigePerks.getState();
  const managerPerks = useManagerPerks.getState();

  return {
    managers: managers.managers,
    compoundInterestBonus: managers.compoundInterestBonus,
    unlockedAchievements: achievements.unlockedAchievements,
    claimedAchievements: achievements.claimedAchievements,
    artifactDiscoveries: artifacts.discoveries,
    artifactTotalDrops: artifacts.totalDrops,
    missions: missions.missions,
    completedMissionIds: missions.completedMissionIds,
    nextMissionId: missions.nextMissionId,
    missionStreak: missions.missionStreak,
    lastMissionCompletedAt: missions.lastMissionCompletedAt,
    rerollsAvailable: missions.rerollsAvailable,
    prestigePerkChoices: prestigePerks.chosenPerks,
    managerPerkChoices: managerPerks.choices,
  };
}

function applyGame(raw: unknown) {
  resetMissionBaseline();
  const gs = validateAndSanitizeGameState(raw, TIME_PERIODS.map((t) => t.id));
  useIdleGame.setState({
    chronocoins: gs.chronocoins,
    totalEarned: gs.totalEarned,
    totalTripsCompleted: gs.totalTripsCompleted,
    totalManagerUpgrades: gs.totalManagerUpgrades,
    totalCustomersServed: gs.totalCustomersServed,
    timeMachineLevel: gs.timeMachineLevel,
    timeMachineCapacity: gs.timeMachineCapacity,
    timeMachineSpeed: gs.timeMachineSpeed,
    timeMachineCount: gs.timeMachineCount,
    customerGenerationRate: gs.customerGenerationRate,
    queueSize: gs.queueSize,
    boardingSpeed: gs.boardingSpeed,
    vipChance: gs.vipChance,
    turnaroundTime: gs.turnaroundTime,
    artifactScanner: gs.artifactScanner,
    offlineInfra: gs.offlineInfra,
    autoDispatch: gs.autoDispatch,
    eraExpertise: gs.eraExpertise,
    waitingCustomers: 0,
    processingCustomers: 0,
    tripEndTime: null,
    customerEntities: [],
    nextCustomerId: gs.nextCustomerId,
    unlockedDestinations: gs.unlockedDestinations,
    currentDestination: gs.currentDestination ?? undefined,
    prestigeLevel: gs.prestigeLevel,
    prestigePoints: gs.prestigePoints,
    tutorialShown: gs.tutorialShown || useIdleGame.getState().tutorialShown,
    lastPlayTime: gs.lastPlayTime || Date.now(),
    coinsPerSecond: gs.coinsPerSecond,
    processingVips: 0,
    _incomeAge: gs.coinsPerSecond > 0 ? 60 : 0,
    _consecutiveTrips: 0,
    _nextWaves: {},
    _pendingOfflineEarnings: 0,
  });
}

// Replaces every field, so nothing from the previous state is mixed in.
function applyProfile(raw: unknown) {
  const ps = validateAndSanitizeProfileState(raw);
  useManagers.setState({ managers: ps.managers, compoundInterestBonus: ps.compoundInterestBonus });
  useAchievements.setState({ unlockedAchievements: ps.unlockedAchievements, claimedAchievements: ps.claimedAchievements });
  useArtifacts.setState({ discoveries: ps.artifactDiscoveries, totalDrops: ps.artifactTotalDrops });
  useMissions.setState({
    missions: ps.missions,
    completedMissionIds: ps.completedMissionIds,
    nextMissionId: ps.nextMissionId,
    missionStreak: ps.missionStreak,
    lastMissionCompletedAt: ps.lastMissionCompletedAt,
    rerollsAvailable: ps.rerollsAvailable,
  });
  useMissions.getState().initializeMissions();
  usePrestigePerks.setState({ chosenPerks: ps.prestigePerkChoices });
  useManagerPerks.setState({ choices: ps.managerPerkChoices });
}

// Progress (prestige level, then lifetime earnings) beats recency: a brand-new
// session always has a newer timestamp than a real save, so "newest wins" would
// let a fresh game wipe months of progress.
export function serverIsAhead(server: any, local: any): boolean {
  const n = (v: unknown) => Number(v) || 0;
  if (n(server.prestigeLevel) !== n(local.prestigeLevel)) return n(server.prestigeLevel) > n(local.prestigeLevel);
  if (n(server.totalEarned) !== n(local.totalEarned)) return n(server.totalEarned) > n(local.totalEarned);
  return n(server.lastPlayTime) > n(local.lastPlayTime);
}

async function fetchServerSave(): Promise<{ game: any | null; profile: any | null; revision: number }> {
  const response = await fetch("/api/load", { credentials: "include", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  const data = await response.json().catch(() => null);
  if (response.status === 404) return { game: null, profile: null, revision: Number(data?.revision) || 0 };
  if (!response.ok || !data?.gameState) throw new Error(`Load failed (${response.status})`);
  return { game: data.gameState, profile: data.profileState ?? null, revision: Number(data.revision) || 0 };
}

// Adopts whichever side has more progress. Returns true if that was the server.
async function reconcile(): Promise<{ applied: boolean; revision: number }> {
  const server = await fetchServerSave();
  const applied = server.game !== null && serverIsAhead(server.game, useIdleGame.getState());
  if (applied) {
    applyGame(server.game);
    if (server.profile) applyProfile(server.profile);
    // After the profile, because managers and perks decide what it's worth.
    useIdleGame.getState().calculateOfflineEarnings();
  }
  saveDebugLog(`Sync: ${applied ? "using account save" : "keeping this browser's save"} (revision ${server.revision})`);
  return { applied, revision: server.revision };
}

function reportSaveError(message: string) {
  if (saveErrorToastShown) return;
  saveErrorToastShown = true;
  const reset = () => { saveErrorToastShown = false; };
  toast.error(message, {
    duration: 8000,
    onDismiss: reset,
    onAutoClose: reset,
  });
}

export const useSaveState = create<SaveState>((set, get) => {
  let syncing = false;

  const attemptSave = async (leaving: boolean): Promise<boolean> => {
    set({ isSaving: true });
    let signedOut = false;
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const body = JSON.stringify({
          gameState: collectGame(),
          profileState: collectProfile(),
          baseRevision: get().revision,
        });
        const response = await fetch("/api/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body,
          keepalive: leaving && new Blob([body]).size < KEEPALIVE_LIMIT_BYTES,
        });
        if (response.ok) {
          const { revision } = await response.json();
          set({ lastSaved: new Date(), revision: Number(revision) || 0 });
          return true;
        }
        signedOut = response.status === 401;
        if (response.status !== 409) throw new Error(`Save failed (${response.status})`);

        // Another device or tab saved since we last looked.
        const { applied, revision } = await reconcile();
        set({ revision });
        if (applied) {
          toast.info("Loaded newer progress from another device.");
          return true;
        }
      }
      throw new Error("Save kept conflicting");
    } catch (error) {
      console.error("Error saving game:", error);
      if (!leaving) reportSaveError(signedOut
        ? "You've been signed out, so progress is only kept in this browser. Sign in again to save it to your account."
        : "Auto-save failed. Progress is kept in this browser and will be retried.");
      return false;
    } finally {
      set({ isSaving: false });
    }
  };

  return {
    isSaving: false,
    lastSaved: null,
    synced: false,
    revision: 0,

    sync: async (userId) => {
      if (syncing || get().synced) return;
      syncing = true;
      try {
        await claimLocalSave(userId);
        const { revision } = await reconcile();
        set({ revision, synced: true });
      } catch (error) {
        // Leave this browser's progress alone; the caller retries.
        saveDebugLog(`Sync failed: ${error instanceof Error ? error.message : String(error)}`, "ERROR");
      } finally {
        syncing = false;
      }
    },

    saveGame: ({ leaving = false } = {}) => {
      if (!get().synced) return Promise.resolve(false);
      // One at a time, or our own overlapping saves would conflict.
      inFlight ??= attemptSave(leaving).finally(() => { inFlight = null; });
      return inFlight;
    },
  };
});

// Expose debug utilities on window for dev/debugging
if (typeof window !== "undefined") {
  (window as any).getSaveDebugLog = getSaveDebugLog;
  (window as any).downloadSaveDebugLog = downloadSaveDebugLog;
}
