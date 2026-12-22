import { useMemo } from "react";
import { TIME_PERIODS, useIdleGame, type IdleGameState } from "./stores/useIdleGame";
import { MANAGER_TYPES, useManagers } from "./stores/useManagers";
import { useManagerPerks } from "./stores/useManagerPerks";
import { getManagerEffects } from "./managerEffects";
import { getBoardingMs, getMaxQueue, getTripParams, getVipRate } from "./tripParams";
import { estimateIncome, type TripParams } from "./tripSimulation";
import { getPrestigeRequirements } from "./balance";

export type CoreUpgrade = "timeMachine" | "capacity" | "speed" | "customerRate" | "buyMachine";
export type OtherUpgrade = "queueSize" | "boardingSpeed" | "autoDispatch" | "vipChance" | "eraExpertise";
export type RecommendationKey = CoreUpgrade | OtherUpgrade | `manager:${string}` | "prestige";

export interface UpgradeROI {
  cost: number;
  projectedGainPerSec: number;
  paybackSeconds: number;
}

const NO_PAYBACK = 9999;
const LABELS: Record<CoreUpgrade | OtherUpgrade, string> = {
  timeMachine: "Time Machine Level",
  capacity: "Capacity",
  speed: "Speed",
  customerRate: "Customer Generation",
  buyMachine: "Another Time Machine",
  queueSize: "Queue Size",
  boardingSpeed: "Boarding Speed",
  autoDispatch: "Auto-Dispatch",
  vipChance: "VIP Chance",
  eraExpertise: "Era Expertise",
};


// Works out what one more level of each upgrade would add to income.
export function analyzeEconomy(game: IdleGameState) {
  const now = getTripParams(game, { temporary: false });
  const { perSec, limitedBy } = estimateIncome(now);
  const perMachine = now.capacity / game.timeMachineCount;

  const change: Record<CoreUpgrade, [cost: number, params: Partial<TripParams>]> = {
    timeMachine: [game.getTimeMachineUpgradeCost(1), { payPerCustomer: now.payPerCustomer * (game.timeMachineLevel + 1) / game.timeMachineLevel }],
    capacity: [game.getCapacityUpgradeCost(1), { capacity: now.capacity + game.timeMachineCount }],
    speed: [game.getSpeedUpgradeCost(1), { travelMs: now.travelMs * game.timeMachineSpeed / (game.timeMachineSpeed + 1) }],
    customerRate: [game.getCustomerRateUpgradeCost(1), { customersPerSec: now.customersPerSec * (game.customerGenerationRate + 1) / game.customerGenerationRate }],
    buyMachine: [game.getTimeMachineBuyCost(1), { capacity: now.capacity + perMachine }],
  };

  const upgrades = {} as Record<CoreUpgrade, UpgradeROI>;
  let best: CoreUpgrade = "timeMachine";
  for (const key of Object.keys(change) as CoreUpgrade[]) {
    const [cost, params] = change[key];
    const gain = Math.max(0, estimateIncome({ ...now, ...params }).perSec - perSec);
    // Ignore rounding noise from upgrades that change nothing.
    const real = gain > perSec * 1e-9 ? gain : 0;
    upgrades[key] = {
      cost,
      projectedGainPerSec: real,
      paybackSeconds: real > 0 ? Math.min(NO_PAYBACK, Math.round(cost / real)) : NO_PAYBACK,
    };
    if (real / cost > upgrades[best].projectedGainPerSec / upgrades[best].cost) best = key;
  }

  // The other upgrades and the team, so that advice covers everything on sale.
  const { vipRate, revenue: perkRevenue, speed: perkSpeed, customerRate: perkCustomers } = getManagerEffects(game.totalTripsCompleted);
  const team = useManagers.getState();
  const revenueBonus = team.getRevenueBonus() + perkRevenue;
  const speedBonus = team.getSpeedBonus() + perkSpeed;
  const customerBonus = team.getCustomerRateBonus() + perkCustomers;
  const expertiseStep = TIME_PERIODS.find((t) => t.id === game.currentDestination)?.specialTrait
    ? (1 + game.eraExpertise * 0.05) / (1 + (game.eraExpertise - 1) * 0.05) : 1;
  const others: [key: RecommendationKey, cost: number, params: Partial<TripParams>][] = [
    ["queueSize", game.getQueueSizeCost(1), { maxQueue: getMaxQueue(game.queueSize + 1) }],
    ["boardingSpeed", game.getBoardingSpeedCost(1), { boardingMs: getBoardingMs(game.boardingSpeed + 1, game.autoDispatch) }],
    ["autoDispatch", game.getAutoDispatchCost(1), { boardingMs: getBoardingMs(game.boardingSpeed, game.autoDispatch + 1) }],
    ["vipChance", game.getVipChanceCost(1), { vipRate: getVipRate(game.vipChance + 1, vipRate) }],
    ["eraExpertise", game.getEraExpertiseCost(1), { payPerCustomer: now.payPerCustomer * expertiseStep }],
  ];
  for (const m of MANAGER_TYPES) {
    if (team.getManagerLevel(m.id) >= m.maxLevel) continue;
    const more = m.bonusPerLevel;
    others.push([`manager:${m.id}`, team.getManagerCost(m.id),
      m.bonusType === "revenue" ? { payPerCustomer: now.payPerCustomer * game.getRevenueMultiplier(revenueBonus + more) / game.getRevenueMultiplier(revenueBonus) }
      : m.bonusType === "speed" ? { travelMs: now.travelMs * game.getSpeedMultiplier(speedBonus) / game.getSpeedMultiplier(speedBonus + more) }
      : { customersPerSec: now.customersPerSec * (1 + customerBonus + more) / (1 + customerBonus) }]);
  }
  let bestOfAll: RecommendationKey = best;
  let value = upgrades[best].projectedGainPerSec / upgrades[best].cost;
  for (const [key, cost, params] of others) {
    const gain = estimateIncome({ ...now, ...params }).perSec - perSec;
    if (gain > perSec * 1e-9 && gain / cost > value) { value = gain / cost; bestOfAll = key; }
  }
  return { perSec, limitedBy, upgrades, best, bestOfAll };
}

export function useEconomyEngine() {
  // Recalculate when something that affects income changes, not on every tick.
  const inputs = useIdleGame((s) => [
    s.timeMachineLevel, s.timeMachineCapacity, s.timeMachineSpeed, s.timeMachineCount, s.customerGenerationRate,
    s.queueSize, s.boardingSpeed, s.autoDispatch, s.vipChance, s.eraExpertise, s.currentDestination,
    s.prestigeLevel, s.prestigePoints, Math.floor(s.totalTripsCompleted / 50),
  ].join());
  const managers = useManagers((s) => s.managers);
  const perks = useManagerPerks((s) => s.choices);
  const nearPrestige = useIdleGame((s) => s.totalEarned > getPrestigeRequirements(s.prestigeLevel).earnReq * 0.8);

  return useMemo(() => {
    const { limitedBy, upgrades, bestOfAll: best } = analyzeEconomy(useIdleGame.getState());
    const manager = MANAGER_TYPES.find((m) => best === `manager:${m.id}`);
    const reason = manager ? manager.description
      : best === "timeMachine" || best === "eraExpertise" ? "Raises every fare"
      : best === "vipChance" ? "Brings more VIPs, who pay extra"
      : limitedBy === "customers" ? "Machines are waiting for customers"
      : "Customers are waiting for machines";
    return {
      bottleneck: limitedBy,
      bottleneckShortLabel: limitedBy === "customers" ? "Customers (not enough arriving)" : "Machines (trips are full)",
      recommendation: nearPrestige ? "Prestige" : manager ? `${manager.name} (in Team)` : `${LABELS[best as CoreUpgrade | OtherUpgrade]}${best in upgrades ? "" : " (in Advanced Operations)"}`,
      recommendationKey: (nearPrestige ? "prestige" : best) as RecommendationKey,
      recommendationReason: nearPrestige ? "You're close to the prestige goal" : `${reason}, and this pays back soonest`,
      upgrades,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputs, managers, perks, nearPrestige]);
}
