// Pure rules for accepting, merging and ranking saves. Kept free of Express and
// database code so they can be tested directly.

const MAX_SAVE_BYTES = 256 * 1024;
const PG_INT_MAX = 2_147_483_647;

const COUNTER_FIELDS = [
  "chronocoins", "totalEarned", "totalTripsCompleted", "totalManagerUpgrades",
  "totalCustomersServed", "timeMachineLevel", "timeMachineCapacity",
  "timeMachineSpeed", "timeMachineCount", "customerGenerationRate", "queueSize",
  "boardingSpeed", "vipChance", "turnaroundTime", "artifactScanner",
  "offlineInfra", "autoDispatch", "eraExpertise", "waitingCustomers",
  "processingCustomers", "nextCustomerId", "prestigeLevel", "prestigePoints",
  "lastPlayTime", "coinsPerSecond",
] as const;

// Reject malformed payloads before they touch the DB. Not a cheat-proof gate
// (clients are authoritative in this game).
export function isValidStatePayload(state: unknown): state is Record<string, unknown> {
  if (state === null || typeof state !== "object" || Array.isArray(state)) return false;
  for (const v of Object.values(state as Record<string, unknown>)) {
    if (typeof v === "number" && !Number.isFinite(v)) return false;
  }
  try {
    return JSON.stringify(state).length <= MAX_SAVE_BYTES;
  } catch {
    return false; // circular / non-serializable
  }
}

export function isValidGameState(state: unknown): state is Record<string, unknown> {
  if (!isValidStatePayload(state)) return false;
  // Every save must carry lifetime earnings; the leaderboard is ranked by it.
  if (typeof state.totalEarned !== "number") return false;
  for (const key of COUNTER_FIELDS) {
    const v = state[key];
    // JSON turns NaN into null; the client repairs those on load, so don't block saving.
    if (v != null && (typeof v !== "number" || v < 0)) return false;
  }
  const eras = state.unlockedDestinations;
  if (eras !== undefined) {
    if (!Array.isArray(eras) || eras.length > 200) return false;
    if (!eras.every((e) => typeof e === "string" && e.length <= 64)) return false;
  }
  return true;
}

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export const revisionOf = (row: any): number => num(row?._rev);

// Bookkeeping keys live beside the game fields in the same JSON document. They
// are server-owned: never accept them from, or send them to, a client.
export function splitRow(row: any) {
  const { _profile, _profileBackup, _backup, _rev, ...game } = row || {};
  return { game, _profile, _profileBackup, _backup, _rev: num(_rev) };
}

// Prestige only goes up, and lifetime earnings only reset on a prestige.
export function isRegression(existing: any, incoming: any): boolean {
  const prevPrestige = num(existing?.prestigeLevel);
  const nextPrestige = num(incoming?.prestigeLevel);
  if (nextPrestige !== prevPrestige) return nextPrestige < prevPrestige;
  return num(incoming?.totalEarned) < num(existing?.totalEarned);
}

const hasGame = (g: any) => g && typeof g === "object" && typeof g.totalEarned === "number";

function betterGame(a: any, b: any) {
  if (!hasGame(a)) return b;
  if (!hasGame(b)) return a;
  return isRegression(a, b) ? a : b;
}

function profileRichness(p: any) {
  return Object.keys(p?.managers || {}).length
    + (p?.unlockedAchievements?.length || 0)
    + (p?.artifactDiscoveries?.length || 0);
}

export function mergeSave(row: any, incoming: { game?: any; profile?: any }) {
  const prev = splitRow(row);
  const game = incoming.game ? splitRow(incoming.game).game : prev.game;
  const merged: any = { ...game, _rev: prev._rev + 1 };

  const backup = incoming.game ? betterGame(prev._backup, prev.game) : prev._backup;
  if (hasGame(backup)) merged._backup = backup;

  if (incoming.profile) {
    merged._profile = incoming.profile;
    const keepOld = profileRichness(prev._profile) >= profileRichness(prev._profileBackup);
    merged._profileBackup = keepOld ? prev._profile : prev._profileBackup;
  } else {
    merged._profile = prev._profile;
    merged._profileBackup = prev._profileBackup;
  }
  return merged;
}

// The leaderboard's counter columns are 32-bit integers.
const toInt = (v: unknown, min = 0) => Math.min(PG_INT_MAX, Math.max(min, Math.floor(num(v))));

export function leaderboardStats(game: any, prev?: any) {
  const best = (v: unknown, p: unknown, min = 0) => Math.max(toInt(v, min), toInt(p, min));
  const eras = Array.isArray(game?.unlockedDestinations) ? game.unlockedDestinations.length : 1;
  return {
    totalEarned: String(Math.max(num(game?.totalEarned), num(prev?.totalEarned))),
    totalTripsCompleted: best(game?.totalTripsCompleted, prev?.totalTripsCompleted),
    totalCustomersServed: best(game?.totalCustomersServed, prev?.totalCustomersServed),
    prestigeLevel: best(game?.prestigeLevel, prev?.prestigeLevel),
    timeMachineCount: best(game?.timeMachineCount, prev?.timeMachineCount, 1),
    unlockedDestinationsCount: best(eras, prev?.unlockedDestinationsCount, 1),
  };
}
