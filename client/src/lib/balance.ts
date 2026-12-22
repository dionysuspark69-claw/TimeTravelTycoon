// The numbers that set how fast the game goes. balance.test.ts
// plays the first hour and fails if it gets much faster or slower.

// Coins to open each era. The first ones are set by hand, then each costs
// ERA_COST_GROWTH times the one before it.
const FIRST_ERA_COSTS = [0, 500, 1e5, 1e7, 5e8, 5e9, 3e10, 2e11, 1e12, 3e12, 1e13, 3e13, 7e13];
const ERA_COST_GROWTH = 2.5;

export function getEraCost(index: number): number {
  if (index < FIRST_ERA_COSTS.length) return FIRST_ERA_COSTS[index];
  const last = FIRST_ERA_COSTS.length - 1;
  return Number((FIRST_ERA_COSTS[last] * ERA_COST_GROWTH ** (index - last)).toPrecision(2));
}

// Price of level 2, and how much each further level multiplies it.
export const UPGRADE_COSTS = {
  timeMachine: [100, 1.87],
  capacity: [50, 1.76],
  speed: [75, 1.82],
  customerRate: [200, 1.98],
  machine: [10000, 3.3],
  queueSize: [150, 1.65],
  boardingSpeed: [80, 1.7],
  vipChance: [500, 2.09],
  turnaround: [120, 1.76],
  artifactScanner: [300, 1.87],
  offlineInfra: [400, 1.98],
  autoDispatch: [1000, 2.2],
  eraExpertise: [800, 2.04],
} as const satisfies Record<string, readonly [base: number, growth: number]>;

export const MANAGER_COST_GROWTH = 1.7;

// How many fares a VIP pays.
export const VIP_PAY = 20;

// Each prestige asks for more than the last and multiplies income about four
// times, so every run takes about as long as the one before.
const FIRST_PRESTIGE_EARNINGS = 1.2e14;
const PRESTIGE_EARNINGS_GROWTH = 6;
const PRESTIGE_POINTS_GROWTH = 4;
const FIRST_PRESTIGE_POINTS = 30;
// Stops the numbers from running past what JavaScript can hold.
const step = (prestigeLevel: number) => Math.min(200, Math.max(0, prestigeLevel));

export function getPrestigeRequirements(prestigeLevel: number) {
  return {
    earnReq: Number((FIRST_PRESTIGE_EARNINGS * PRESTIGE_EARNINGS_GROWTH ** step(prestigeLevel)).toPrecision(2)),
    levelReq: Math.min(200, 35 + prestigeLevel * 3),
    countReq: Math.min(50, 5 + prestigeLevel),
  };
}

// Earning more than the goal first gives extra points, but less and less.
export function getPrestigePoints(totalEarned: number, prestigeLevel: number): number {
  const over = Math.max(0, Number(totalEarned) || 0) / getPrestigeRequirements(prestigeLevel).earnReq;
  return Math.max(1, Math.floor(FIRST_PRESTIGE_POINTS * PRESTIGE_POINTS_GROWTH ** step(prestigeLevel) * over ** 0.3));
}

// What prestige points multiply income by.
export const getPrestigeMultiplier = (points: number) => 1 + points * 0.1;
