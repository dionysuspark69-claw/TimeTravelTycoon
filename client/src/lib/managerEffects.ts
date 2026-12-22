import { MANAGER_TYPES, useManagers } from "./stores/useManagers";
import { MANAGER_PERK_BRANCHES, useManagerPerks } from "./stores/useManagerPerks";

// What each manager's level 10 and 25 perk actually does.
interface Effect {
  customerRate?: number;
  speed?: number;
  revenue?: number;
  capacityPerMachine?: number;
  instantChance?: number;
  fasterTrips?: [chance: number, multiplier: number];
  jackpot?: [chance: number, multiplier: number];
  // Extra customers joining the queue at intervals.
  wave?: { everyMs: number; count: number };
  vipRate?: number;
  everyFifthDouble?: boolean;
  cascadeChance?: number;
  momentum?: boolean;
  // These grow with trips made since the last prestige, up to a limit.
  revenuePerTrip?: { each: number; max: number };
}

const MINUTE = 60_000;

const EFFECTS: Record<string, Effect> = {
  // Specializations, by option id
  recruiter_beacon: { customerRate: 0.2 },
  recruiter_rush: { customerRate: 0.15, speed: 0.05 },
  recruiter_vip: { vipRate: 2 }, // capped with the VIP upgrade, see getVipRate
  recruiter_bulk: { capacityPerMachine: 2 },
  tech_slipstream: { instantChance: 0.5 },
  tech_precision: { speed: 0.2 },
  tech_overclock: {}, // active, see useManagers
  tech_momentum: { momentum: true },
  acct_compound: {}, // accumulates in useManagers
  acct_surge: { everyFifthDouble: true },
  acct_timeshare: { jackpot: [0.05, 3] },
  acct_optimizer: { revenue: 0.15 },
  tlo_multiline: { capacityPerMachine: 1 },
  tlo_efficiency: { customerRate: 0.3 },
  tlo_convergence: { wave: { everyMs: 5 * MINUTE, count: 50 } },
  tlo_cascade: { cascadeChance: 0.2 },
  // Fixed perks, by manager and level
  "chrono-mechanic:10": { fasterTrips: [0.25, 2] },
  "chrono-mechanic:25": { instantChance: 0.1 },
  "temporal-marketing:10": { customerRate: 0.2 },
  "temporal-marketing:25": { customerRate: 0.5 },
  "paradox-handler:10": { speed: 0.1 },
  "paradox-handler:25": { speed: 0.25 },
  "time-banker:10": { revenue: 0.15 },
  "time-banker:25": { jackpot: [0.1, 5] },
  "dimension-scout:10": { wave: { everyMs: 1.5 * MINUTE, count: 5 } },
  "dimension-scout:25": { customerRate: 1 },
  "warp-engineer:10": { fasterTrips: [0.4, 3] },
  "warp-engineer:25": { speed: 0.4 },
  "temporal-economist:10": { revenuePerTrip: { each: 0.001, max: 0.25 } },
  "temporal-economist:25": { revenue: 0.75 },
  "chrono-influencer:10": { wave: { everyMs: 2 * MINUTE, count: 25 } },
  "chrono-influencer:25": { wave: { everyMs: 12 * MINUTE, count: 200 } },
  "quantum-accelerator:10": { instantChance: 0.2 },
  "quantum-accelerator:25": { speed: 0.5 },
  "future-trader:10": { revenue: 0.25 },
  "future-trader:25": { jackpot: [0.15, 10] },
  "chrono-investor:10": { revenuePerTrip: { each: 0.005, max: 1 } },
  "chrono-investor:25": { revenue: 1 },
};

export function getManagerEffects(tripsThisRun: number) {
  const total = {
    customerRate: 0, speed: 0, revenue: 0, capacityPerMachine: 0, vipRate: 1,
    instantChance: 0, cascadeChance: 0, everyFifthDouble: false, momentum: false,
    fasterTrips: [] as [number, number][],
    jackpots: [] as [number, number][],
    waves: [] as { id: string; everyMs: number; count: number }[],
  };
  const { getManagerLevel } = useManagers.getState();
  const { getChosenPerk } = useManagerPerks.getState();
  let notInstant = 1;

  for (const manager of MANAGER_TYPES) {
    const level = getManagerLevel(manager.id);
    for (const milestone of [10, 25]) {
      if (level < milestone) continue;
      const branch = MANAGER_PERK_BRANCHES[manager.id]?.find((b) => b.milestone === milestone);
      const id = branch
        ? getChosenPerk(manager.id, milestone) ?? branch.optionA.id
        : `${manager.id}:${milestone}`;
      const e = EFFECTS[id];
      if (!e) continue;
      total.customerRate += e.customerRate ?? 0;
      total.speed += e.speed ?? 0;
      total.revenue += e.revenue ?? 0;
      total.capacityPerMachine += e.capacityPerMachine ?? 0;
      total.vipRate *= e.vipRate ?? 1;
      total.cascadeChance += e.cascadeChance ?? 0;
      notInstant *= 1 - (e.instantChance ?? 0);
      total.everyFifthDouble ||= e.everyFifthDouble ?? false;
      total.momentum ||= e.momentum ?? false;
      if (e.fasterTrips) total.fasterTrips.push(e.fasterTrips);
      if (e.jackpot) total.jackpots.push(e.jackpot);
      if (e.wave) total.waves.push({ id, ...e.wave });
      if (e.revenuePerTrip) total.revenue += Math.min(e.revenuePerTrip.max, tripsThisRun * e.revenuePerTrip.each);
    }
  }
  total.instantChance = 1 - notInstant;
  return total;
}
