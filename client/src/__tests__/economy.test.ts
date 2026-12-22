import { beforeEach, describe, expect, it, vi } from "vitest";
import { estimateIncome, stepTrips, type TripParams, type TripState } from "../lib/tripSimulation";
import { getTripParams } from "../lib/tripParams";
import { getManagerEffects } from "../lib/managerEffects";
import { MANAGER_TYPES, useManagers } from "../lib/stores/useManagers";
import { MANAGER_PERK_BRANCHES, useManagerPerks } from "../lib/stores/useManagerPerks";
import { usePrestigePerks } from "../lib/stores/usePrestigePerks";
import { useIdleGame } from "../lib/stores/useIdleGame";
import { useMissions, type Mission } from "../lib/stores/useMissions";
import { useDailyReward } from "../lib/stores/useDailyReward";
import { analyzeEconomy } from "../lib/useEconomyEngine";
import { resetLocalProgress } from "../lib/localSave";

const base: TripParams = {
  customersPerSec: 2, maxQueue: 35, capacity: 3, travelMs: 1500, boardingMs: 500, payPerCustomer: 10,
  vipRate: 0, vipPay: 100, instantChance: 0, fasterTrips: [], jackpots: [], everyFifthDouble: false,
  cascadeChance: 0, momentum: false,
};

// Small repeatable random generator, so averages don't vary between runs.
function seeded(seed = 1) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function simulate(p: Partial<TripParams>, { seconds = 2000, stepMs = 100 } = {}) {
  const params = { ...base, ...p };
  const random = seeded();
  let state: TripState = { waiting: 0, riders: 0, vips: 0, tripEndTime: null, consecutive: 0, trips: 0 };
  let earned = 0;
  let now = 0;
  while (now < seconds * 1000) {
    now += stepMs;
    const r = stepTrips(state, params, stepMs, now, random);
    earned += r.earned;
    state = r;
  }
  return earned / seconds;
}

beforeEach(() => {
  localStorage.clear();
  resetLocalProgress();
  vi.restoreAllMocks();
});

describe("trips", () => {
  it("never earn less with more speed, capacity or customers", () => {
    for (const customersPerSec of [0.5, 2, 6]) {
      for (const capacity of [1, 3, 8]) {
        const start = simulate({ customersPerSec, capacity });
        for (const better of [{ travelMs: 1000 }, { travelMs: 250 }, { capacity: capacity * 2 }, { customersPerSec: customersPerSec * 2 }]) {
          // 1%: which trips happen to finish inside the window
          expect(simulate({ customersPerSec, capacity, ...better })).toBeGreaterThanOrEqual(start * 0.99);
        }
      }
    }
  });

  it("earn the same at any frame rate", () => {
    const reference = simulate({ travelMs: 200, boardingMs: 100, customersPerSec: 20 }, { stepMs: 16 });
    for (const stepMs of [50, 100, 500]) {
      expect(simulate({ travelMs: 200, boardingMs: 100, customersPerSec: 20 }, { stepMs }) / reference).toBeCloseTo(1, 1);
    }
  });

  it.each<[string, Partial<TripParams>]>([
    ["plain", {}],
    ["short of customers", { customersPerSec: 0.7 }],
    ["VIPs", { vipRate: 0.1 }],
    ["large machines", { capacity: 1000, customersPerSec: 900, maxQueue: 5000, vipRate: 0.05 }],
    ["every perk", { customersPerSec: 20, instantChance: 0.3, cascadeChance: 0.2, fasterTrips: [[0.25, 2]], jackpots: [[0.1, 5]], everyFifthDouble: true, momentum: true }],
  ])("match the estimate used for offline pay: %s", (_name, p) => {
    const ratio = simulate(p, { seconds: 20000 }) / estimateIncome({ ...base, ...p }).perSec;
    expect(ratio).toBeGreaterThan(0.93);
    expect(ratio).toBeLessThan(1.07);
  });

  it("do not leave empty, and keep the queue within its limit", () => {
    const empty = stepTrips({ waiting: 0.5, riders: 0, vips: 0, tripEndTime: null, consecutive: 0, trips: 0 }, { ...base, customersPerSec: 0 }, 100, 100);
    expect(empty.tripEndTime).toBeNull();
    const full = stepTrips({ waiting: 34, riders: 3, vips: 0, tripEndTime: 1e9, consecutive: 0, trips: 0 }, { ...base, customersPerSec: 1000 }, 100, 100);
    expect(full.waiting).toBe(35);
  });
});

describe("perks", () => {
  it("every manager perk changes something", () => {
    for (const manager of MANAGER_TYPES) {
      for (const milestone of [10, 25]) {
        const branch = MANAGER_PERK_BRANCHES[manager.id]?.find((b) => b.milestone === milestone);
        for (const choice of branch ? [branch.optionA.id, branch.optionB.id] : [null]) {
          // These two work through their own button and counter.
          if (choice === "tech_overclock" || choice === "acct_compound") continue;
          useManagers.setState({ managers: {} });
          const none = JSON.stringify(getManagerEffects(100));
          useManagers.setState({ managers: { [manager.id]: milestone } });
          // Silence the lower milestone by comparing against it.
          let before = none;
          if (milestone === 25) {
            useManagers.setState({ managers: { [manager.id]: 24 } });
            before = JSON.stringify(getManagerEffects(100));
            useManagers.setState({ managers: { [manager.id]: 25 } });
          }
          useManagerPerks.setState({ choices: choice ? { [`${manager.id}_${milestone}`]: choice } : {} });
          expect(JSON.stringify(getManagerEffects(100)), `${manager.id} ${milestone} ${choice ?? ""}`).not.toBe(before);
        }
      }
    }
  });

  it("compound interest grows once per 100 trips", () => {
    useManagers.setState({ managers: { accountant: 10 } });
    useIdleGame.setState({ totalTripsCompleted: 99, processingCustomers: 1, tripEndTime: Date.now() - 1 });
    useIdleGame.getState().update(16);
    expect(useManagers.getState().compoundInterestBonus).toBeCloseTo(0.01);
    useIdleGame.getState().update(16);
    expect(useManagers.getState().compoundInterestBonus).toBeCloseTo(0.01);
  });

  it("prestige perks lower manager costs and raise fares", () => {
    const cost = useManagers.getState().getManagerCost("recruiter");
    const fare = useIdleGame.getState().getCurrentFare();
    usePrestigePerks.setState({ chosenPerks: { manager_xp: 2, destination_fares: 5 } });
    expect(useManagers.getState().getManagerCost("recruiter")).toBeCloseTo(cost * 0.7, -1);
    expect(useIdleGame.getState().getCurrentFare()).toBeGreaterThan(fare);
  });
});

describe("upgrades", () => {
  it("cost more at every level, however high", () => {
    const { calculateBulkCost } = useIdleGame.getState();
    for (let level = 1; level < 200; level++) {
      expect(calculateBulkCost(50, 1.7, level + 1, 1)).toBeGreaterThan(calculateBulkCost(50, 1.7, level, 1));
    }
  });

  it("advice follows the real bottleneck", () => {
    useIdleGame.setState({ timeMachineSpeed: 50, timeMachineCapacity: 50 });
    const starved = analyzeEconomy(useIdleGame.getState());
    expect(starved.limitedBy).toBe("customers");
    expect(starved.upgrades.speed.projectedGainPerSec).toBe(0);
    expect(starved.upgrades.customerRate.projectedGainPerSec).toBeGreaterThan(0);

    useIdleGame.setState({ timeMachineSpeed: 1, timeMachineCapacity: 1, customerGenerationRate: 50 });
    const crowded = analyzeEconomy(useIdleGame.getState());
    expect(crowded.limitedBy).toBe("machines");
    expect(crowded.upgrades.customerRate.projectedGainPerSec).toBe(0);
    expect(crowded.upgrades.capacity.projectedGainPerSec).toBeGreaterThan(0);
  });

  it("advice includes the team and the advanced upgrades", () => {
    const cheap = { timeMachineLevel: 30, timeMachineCapacity: 30, timeMachineSpeed: 30, customerGenerationRate: 30, timeMachineCount: 9 };
    useIdleGame.setState({ ...cheap, vipChance: 1, boardingSpeed: 12, queueSize: 12, autoDispatch: 12 });
    // The first VIP level brings one VIP in 50 customers.
    expect(analyzeEconomy(useIdleGame.getState()).bestOfAll).toBe("vipChance");
    useIdleGame.setState({ vipChance: 30 });
    expect(analyzeEconomy(useIdleGame.getState()).bestOfAll).toMatch(/^manager:/);
  });
});

describe("time away", () => {
  const HOUR = 3600_000;

  it("pays the steady rate once, without counting prestige twice", () => {
    useIdleGame.setState({ prestigeLevel: 2, prestigePoints: 100, lastPlayTime: Date.now() - HOUR });
    const g = useIdleGame.getState();
    const earned = g.calculateOfflineEarnings();
    expect(earned / (g.getSteadyIncome() * 3600 * 0.4)).toBeCloseTo(1, 2);
    expect(g.calculateOfflineEarnings()).toBe(earned);
    const before = useIdleGame.getState().chronocoins;
    g.claimOfflineEarnings();
    expect(useIdleGame.getState().chronocoins).toBe(before + earned);
    expect(g.calculateOfflineEarnings()).toBe(0);
  });

  it("does not count time spent playing", () => {
    useIdleGame.setState({ lastPlayTime: Date.now() - HOUR });
    useIdleGame.getState().update(16);
    expect(useIdleGame.getState().calculateOfflineEarnings()).toBe(0);
  });

  it("keeps unclaimed time if the page closes before claiming", () => {
    const left = Date.now() - HOUR;
    useIdleGame.setState({ lastPlayTime: left });
    useIdleGame.getState().calculateOfflineEarnings();
    useIdleGame.getState().update(16);
    expect(useIdleGame.getState().lastPlayTime).toBe(left);
  });

  it("recovers if the clock was ahead", () => {
    useIdleGame.setState({ lastPlayTime: Date.now() + 10 * HOUR });
    expect(useIdleGame.getState().calculateOfflineEarnings()).toBe(0);
    const day = Math.floor(Date.now() / (24 * HOUR));
    useDailyReward.setState({ lastClaimedDay: day + 400, streak: 9 });
    expect(useDailyReward.getState().canClaim()).toBe(true);
    expect(useDailyReward.getState().nextStreak()).toBe(1);
    useDailyReward.setState({ lastClaimedDay: day });
    expect(useDailyReward.getState().canClaim()).toBe(false);
  });

  it("caps the daily reward for long-time players", () => {
    useIdleGame.setState({ totalEarned: 1e15 });
    const perSec = useIdleGame.getState().getSteadyIncome();
    expect(useDailyReward.getState().previewReward()).toBeLessThanOrEqual(Math.max(500, perSec * 7200));
  });
});

describe("missions", () => {
  const mission = (m: Partial<Mission>): Mission => ({ id: "t", type: "earn_coins", description: "", progress: 0, target: 100, reward: 1000, ...m });
  const only = (m: Partial<Mission>) => useMissions.setState({ missions: [mission(m)], nextMissionId: 50 });
  const check = () => useMissions.getState().checkProgress();

  it("count only what happens after they start", () => {
    useIdleGame.setState({ totalEarned: 1e9, totalTripsCompleted: 5000 });
    only({});
    check();
    expect(useMissions.getState().missions[0]).toMatchObject({ id: "t", progress: 0 });
    useIdleGame.getState().addChronocoins(40);
    check();
    expect(useMissions.getState().missions[0].progress).toBe(40);
  });

  it("pay the reward with the prestige perk and start another", () => {
    usePrestigePerks.setState({ chosenPerks: { mission_rewards: 4 } });
    only({ target: 10 });
    check();
    useIdleGame.setState({ totalEarned: 10 });
    check();
    expect(useIdleGame.getState().chronocoins).toBe(2000);
    expect(useMissions.getState().missions).toHaveLength(1);
    expect(useMissions.getState().missions[0].id).not.toBe("t");
    expect(useMissions.getState().missionStreak).toBe(1);
  });

  it("replace an expired timed mission without a reward", () => {
    only({ type: "earn_in_time", timeLimit: 1000, startedAt: Date.now() - 2000 });
    check();
    expect(useMissions.getState().missions).toHaveLength(1);
    expect(useMissions.getState().missions[0].id).not.toBe("t");
    expect(useIdleGame.getState().chronocoins).toBe(0);
  });

  it("are never already complete or impossible when offered", () => {
    useIdleGame.setState({ timeMachineLevel: 300 });
    for (let i = 0; i < 300; i++) {
      const m = useMissions.getState().generateMission();
      expect(m.target).toBeGreaterThan(m.type === "reach_level" ? 300 : 0);
      if (m.type === "hire_manager") expect(m.target).toBeLessThanOrEqual(6);
    }
  });

  it("carry over from older saves", () => {
    useMissions.setState({ missions: [mission({ icon: "⛓️" }), mission({ id: "u", icon: "CC" })] });
    useMissions.getState().initializeMissions();
    const { missions } = useMissions.getState();
    expect(missions).toHaveLength(3);
    expect(missions[0]).toMatchObject({ id: "t", isChain: true });
    expect(missions[1]).toMatchObject({ id: "u", isChain: false });
  });
});

it("trip parameters stay finite for extreme saves", () => {
  useIdleGame.setState({ timeMachineLevel: 5000, timeMachineCount: 500, timeMachineSpeed: 5000, prestigePoints: 1e6 });
  for (const value of Object.values(getTripParams(useIdleGame.getState()))) {
    if (typeof value === "number") expect(Number.isFinite(value)).toBe(true);
  }
});
