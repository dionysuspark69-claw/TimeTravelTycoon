import type { useIdleGame } from "./stores/useIdleGame";
import { useManagers } from "./stores/useManagers";
import { useMissions } from "./stores/useMissions";
import { useEvents } from "./stores/useEvents";
import { useAdBoosts } from "./stores/useAdBoosts";
import { useChronoMeter } from "./stores/useChronoMeter";
import { getManagerEffects } from "./managerEffects";
import type { TripParams } from "./tripSimulation";

type GameState = ReturnType<typeof useIdleGame.getState>;

export const VIP_PAY = 100;
export const getMaxQueue = (queueSize: number) => 25 + queueSize * 10;
// 0% until the upgrade (or a manager's perk) opens it up, then 1% a level to 20%.
export const getVipRate = (vipChance: number, perkMultiplier = 1) =>
  vipChance > 1 || perkMultiplier > 1 ? Math.min(0.2, Math.max(1, vipChance) * 0.01 * perkMultiplier) : 0;
export const getBoardingMs = (boardingSpeed: number, autoDispatch: number) =>
  Math.max(50, 500 - (boardingSpeed - 1) * 40) * Math.max(0.4, 1 - (autoDispatch - 1) * 0.05);

export interface CurrentTripParams extends TripParams {
  // Income without events, boosts and streaks, as a share of current income.
  // Null while something temporary changes the number of passengers.
  steadyShare: number | null;
  waves: { id: string; everyMs: number; count: number }[];
}

// Turns upgrades, managers, era and temporary boosts into trip parameters.
// temporary: false leaves out everything that will wear off.
export function getTripParams(game: GameState, { temporary = true } = {}): CurrentTripParams {
  const managers = useManagers.getState();
  const perks = getManagerEffects(game.totalTripsCompleted);
  const events = useEvents.getState().getActiveMultipliers();
  const boosts = useAdBoosts.getState();
  const streak = useMissions.getState().getStreakBonus();
  const overclock = managers.overclockActive ? 1000 : 1;
  const chrono = useChronoMeter.getState().getBonus();

  const boost = {
    customers: events.customers * boosts.getCustomerMultiplier(),
    speed: events.speed * boosts.getSpeedMultiplier() * overclock * (1 + streak.speedBonus),
    revenue: events.revenue * boosts.getRevenueMultiplier() * (1 + streak.revenueBonus),
  };
  if (!temporary) boost.customers = boost.speed = boost.revenue = 1;

  const managerRevenue = 1 + managers.getRevenueBonus() + perks.revenue;
  const steadyRevenue = game.getRevenueMultiplier(managerRevenue - 1);
  const revenue = game.getRevenueMultiplier(managerRevenue * boost.revenue - 1, temporary ? chrono : 0);
  const speed = game.timeMachineSpeed
    * game.getSpeedMultiplier((1 + managers.getSpeedBonus() + perks.speed) * boost.speed - 1);

  return {
    customersPerSec: game.customerGenerationRate * 0.5 * game.getEraCustomerMultiplier()
      * (1 + managers.getCustomerRateBonus() + perks.customerRate) * boost.customers,
    maxQueue: getMaxQueue(game.queueSize),
    capacity: (game.timeMachineCapacity + perks.capacityPerMachine) * game.timeMachineCount,
    travelMs: 3000 / Math.max(0.01, speed),
    boardingMs: getBoardingMs(game.boardingSpeed, game.autoDispatch),
    payPerCustomer: game.getCurrentFare() * revenue,
    vipRate: getVipRate(game.vipChance, perks.vipRate),
    vipPay: VIP_PAY,
    instantChance: perks.instantChance,
    cascadeChance: perks.cascadeChance,
    everyFifthDouble: perks.everyFifthDouble,
    momentum: perks.momentum,
    fasterTrips: perks.fasterTrips,
    jackpots: perks.jackpots,
    waves: perks.waves,
    steadyShare: boost.customers !== 1 || boost.speed > 1 + streak.speedBonus ? null : steadyRevenue / revenue,
  };
}
