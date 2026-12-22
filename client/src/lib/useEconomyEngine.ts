import { useMemo } from "react";
import { useIdleGame, type IdleGameState } from "./stores/useIdleGame";
import { useManagers } from "./stores/useManagers";
import { useManagerPerks } from "./stores/useManagerPerks";
import { getTripParams } from "./tripParams";
import { estimateIncome, type TripParams } from "./tripSimulation";
import { getPrestigeRequirements } from "./utils";

export type CoreUpgrade = "timeMachine" | "capacity" | "speed" | "customerRate" | "buyMachine";
export type RecommendationKey = CoreUpgrade | "prestige";

export interface UpgradeROI {
  cost: number;
  projectedGainPerSec: number;
  paybackSeconds: number;
}

const NO_PAYBACK = 9999;
const LABELS: Record<CoreUpgrade, string> = {
  timeMachine: "Time Machine Level",
  capacity: "Capacity",
  speed: "Speed",
  customerRate: "Customer Generation",
  buyMachine: "Another Time Machine",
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
  return { perSec, limitedBy, upgrades, best };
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
    const { limitedBy, upgrades, best } = analyzeEconomy(useIdleGame.getState());
    const reason = best === "timeMachine" ? "Raises every fare"
      : limitedBy === "customers" ? "Machines are waiting for customers"
      : "Customers are waiting for machines";
    return {
      bottleneck: limitedBy,
      bottleneckShortLabel: limitedBy === "customers" ? "Customers (not enough arriving)" : "Machines (trips are full)",
      recommendation: nearPrestige ? "Prestige" : LABELS[best],
      recommendationKey: (nearPrestige ? "prestige" : best) as RecommendationKey,
      recommendationReason: nearPrestige ? "You're close to the prestige goal" : `${reason}, and this pays back soonest`,
      upgrades,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputs, managers, perks, nearPrestige]);
}
