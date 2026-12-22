export interface GameStateSchema {
  chronocoins: number;
  totalEarned: number;
  totalTripsCompleted: number;
  totalManagerUpgrades: number;
  totalCustomersServed: number;
  timeMachineLevel: number;
  timeMachineCapacity: number;
  timeMachineSpeed: number;
  timeMachineCount: number;
  customerGenerationRate: number;
  queueSize: number;
  boardingSpeed: number;
  vipChance: number;
  turnaroundTime: number;
  artifactScanner: number;
  offlineInfra: number;
  autoDispatch: number;
  eraExpertise: number;
  nextCustomerId: number;
  unlockedDestinations: string[];
  currentDestination: string | null;
  prestigeLevel: number;
  prestigePoints: number;
  tutorialShown: boolean;
  lastPlayTime: number;
  coinsPerSecond: number;
  // Note: waitingCustomers, processingCustomers, customerEntities, tripEndTime are runtime-only; do not restore
}

// Must match a brand-new game: every upgrade is a level that starts at 1.
const DEFAULT_GAME_STATE: GameStateSchema = {
  chronocoins: 0,
  totalEarned: 0,
  totalTripsCompleted: 0,
  totalManagerUpgrades: 0,
  totalCustomersServed: 0,
  timeMachineLevel: 1,
  timeMachineCapacity: 1,
  timeMachineSpeed: 1,
  timeMachineCount: 1,
  customerGenerationRate: 1,
  queueSize: 1,
  boardingSpeed: 1,
  vipChance: 1,
  turnaroundTime: 1,
  artifactScanner: 1,
  offlineInfra: 1,
  autoDispatch: 1,
  eraExpertise: 1,
  nextCustomerId: 0,
  unlockedDestinations: ["dinosaur"],
  currentDestination: "dinosaur",
  prestigeLevel: 0,
  prestigePoints: 0,
  tutorialShown: false,
  lastPlayTime: Date.now(),
  coinsPerSecond: 0,
};

function isNumber(value: any, positive = false): boolean {
  return typeof value === "number" && Number.isFinite(value) && (!positive || value >= 0);
}

function isString(value: any): boolean {
  return typeof value === "string";
}

function isBoolean(value: any): boolean {
  return typeof value === "boolean";
}

function isArray(value: any): boolean {
  return Array.isArray(value);
}

/**
 * Validates the loaded gameState object. Returns a clean state:
 * - If valid, returns the state with missing fields defaulted.
 * - If corrupt beyond repair, returns DEFAULT_GAME_STATE and logs issues.
 */
export function validateAndSanitizeGameState(raw: any, knownEras?: readonly string[]): GameStateSchema {
  const issues: string[] = [];
  const sanitized: any = { ...DEFAULT_GAME_STATE };

  if (!raw || typeof raw !== "object") {
    issues.push("Save file root is not an object; using default state");
    return { ...DEFAULT_GAME_STATE, _validationIssues: issues } as any;
  }

  // Helper to assign with type/range check
  const assign = (key: keyof GameStateSchema, validator: (v: any) => boolean, fallback: any) => {
    if (raw.hasOwnProperty(key) && validator(raw[key])) {
      sanitized[key] = raw[key];
    } else if (raw.hasOwnProperty(key)) {
      issues.push(`Field '${key}' has invalid type or value; using default`);
      sanitized[key] = fallback;
    } else {
      sanitized[key] = fallback;
    }
  };

  const isCount = (v: any) => isNumber(v, true);
  for (const key of ["chronocoins", "totalEarned", "totalTripsCompleted", "totalManagerUpgrades",
    "totalCustomersServed", "nextCustomerId", "prestigeLevel", "prestigePoints", "coinsPerSecond"] as const) {
    assign(key, isCount, DEFAULT_GAME_STATE[key]);
  }
  // Upgrade levels have no upper limit in the game, so none is applied here.
  for (const key of ["timeMachineLevel", "timeMachineCapacity", "timeMachineSpeed", "timeMachineCount",
    "customerGenerationRate", "queueSize", "boardingSpeed", "vipChance", "turnaroundTime",
    "artifactScanner", "offlineInfra", "autoDispatch", "eraExpertise"] as const) {
    assign(key, isCount, DEFAULT_GAME_STATE[key]);
    sanitized[key] = Math.max(1, sanitized[key]);
  }
  assign("tutorialShown", isBoolean, DEFAULT_GAME_STATE.tutorialShown);
  assign("lastPlayTime", isCount, Date.now());

  const isEra = (v: any) => isString(v) && (!knownEras || knownEras.includes(v));
  const eras = isArray(raw.unlockedDestinations) ? raw.unlockedDestinations.filter(isEra) : [];
  if (raw.unlockedDestinations !== undefined && eras.length === 0) issues.push("unlockedDestinations invalid; resetting");
  sanitized.unlockedDestinations = eras.length > 0 ? Array.from(new Set(eras)) : [...DEFAULT_GAME_STATE.unlockedDestinations];
  sanitized.currentDestination = sanitized.unlockedDestinations.includes(raw.currentDestination)
    ? raw.currentDestination
    : sanitized.unlockedDestinations[sanitized.unlockedDestinations.length - 1];

  if (issues.length > 0) {
    sanitized._validationIssues = issues;
    console.warn("Save validation issues:", issues);
  }

  return sanitized;
}

export function profileStateDefaults() {
  return {
    managers: {},
    compoundInterestBonus: 0,
    unlockedAchievements: [],
    claimedAchievements: [],
    artifactDiscoveries: [],
    artifactTotalDrops: 0,
    missions: [],
    completedMissionIds: [],
    nextMissionId: 0,
    missionStreak: 0,
    lastMissionCompletedAt: 0,
    rerollsAvailable: 1,
    prestigePerkChoices: {},
    managerPerkChoices: {},
  };
}

export function validateAndSanitizeProfileState(raw: any): any {
  const defaults = profileStateDefaults();
  const issues: string[] = [];
  const sanitized: any = { ...defaults };

  if (!raw || typeof raw !== "object") {
    issues.push("Profile state invalid; using defaults");
    sanitized._validationIssues = issues;
    return sanitized;
  }

  // managers: object with numeric keys, values any (but we just pass through)
  if (raw.managers && typeof raw.managers === "object" && !Array.isArray(raw.managers)) {
    sanitized.managers = Object.fromEntries(
      Object.entries(raw.managers).filter(([, level]) => isNumber(level, true))
    );
  } else if (raw.managers) {
    issues.push("managers invalid; using {}");
    sanitized.managers = {};
  }

  if (isNumber(raw.compoundInterestBonus)) {
    sanitized.compoundInterestBonus = raw.compoundInterestBonus;
  }

  if (isArray(raw.unlockedAchievements)) {
    sanitized.unlockedAchievements = raw.unlockedAchievements.filter(isString);
  }
  if (isArray(raw.claimedAchievements)) {
    sanitized.claimedAchievements = raw.claimedAchievements.filter(isString);
  }

  if (isArray(raw.artifactDiscoveries)) {
    sanitized.artifactDiscoveries = raw.artifactDiscoveries.filter(
      (d: any) => d && typeof d === "object" && typeof d.artifactId === "string"
    );
  }
  if (isNumber(raw.artifactTotalDrops)) {
    sanitized.artifactTotalDrops = raw.artifactTotalDrops;
  }

  if (isArray(raw.missions)) {
    sanitized.missions = raw.missions.filter(
      (m: any) => m && typeof m === "object" && isString(m.id) && isString(m.type) && isNumber(m.target)
    );
  }
  if (isArray(raw.completedMissionIds)) {
    // Trim to last 200 — older IDs are never needed (active missions always have fresh IDs).
    // This shrinks bloated saves from veteran players on the next save cycle.
    sanitized.completedMissionIds = raw.completedMissionIds
      .filter((id: any) => typeof id === "number" || typeof id === "string")
      .slice(-200);
  }
  if (isNumber(raw.nextMissionId)) {
    sanitized.nextMissionId = raw.nextMissionId;
  }
  if (isNumber(raw.missionStreak)) {
    sanitized.missionStreak = Math.max(0, raw.missionStreak);
  }
  if (isNumber(raw.lastMissionCompletedAt)) {
    sanitized.lastMissionCompletedAt = raw.lastMissionCompletedAt;
  }
  if (raw.rerollsAvailable !== undefined) {
    sanitized.rerollsAvailable = isNumber(raw.rerollsAvailable, true) ? raw.rerollsAvailable : 1;
  }

  if (raw.prestigePerkChoices && typeof raw.prestigePerkChoices === "object" && !Array.isArray(raw.prestigePerkChoices)) {
    sanitized.prestigePerkChoices = raw.prestigePerkChoices;
  }
  if (raw.managerPerkChoices && typeof raw.managerPerkChoices === "object" && !Array.isArray(raw.managerPerkChoices)) {
    sanitized.managerPerkChoices = raw.managerPerkChoices;
  }

  if (issues.length > 0) {
    sanitized._validationIssues = issues;
    console.warn("Profile validation issues:", issues);
  }

  return sanitized;
}
