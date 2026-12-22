// The money-making loop: customers arrive, queue, board, travel and pay. Works
// on plain counts so results don't depend on frame rate or on what is drawn.

export interface TripParams {
  customersPerSec: number;
  maxQueue: number;
  capacity: number;
  travelMs: number;
  boardingMs: number;
  // What one ordinary passenger pays, all multipliers included.
  payPerCustomer: number;
  vipRate: number;
  vipPay: number;
  // Chances rolled for each trip.
  instantChance: number;
  fasterTrips: [chance: number, multiplier: number][];
  jackpots: [chance: number, multiplier: number][];
  everyFifthDouble: boolean;
  cascadeChance: number;
  momentum: boolean;
}

export interface TripState {
  waiting: number;
  riders: number;
  vips: number;
  tripEndTime: number | null;
  // Trips made back to back, for the Momentum perk.
  consecutive: number;
  trips: number;
}

export interface TripResult extends TripState {
  earned: number;
  served: number;
  tripsCompleted: number;
}

const MAX_TRIPS_PER_STEP = 50;
const IDLE_RESET_MS = 1000;

function countVips(riders: number, rate: number, random: () => number): number {
  if (rate <= 0) return 0;
  if (riders > 200) {
    // Normal approximation, so huge machines don't cost a roll per passenger.
    const gauss = Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
    const guess = Math.round(riders * rate + gauss * Math.sqrt(riders * rate * (1 - rate)));
    return Math.min(riders, Math.max(0, guess));
  }
  let vips = 0;
  for (let i = 0; i < riders; i++) if (random() < rate) vips++;
  return vips;
}

export function stepTrips(
  state: TripState, p: TripParams, deltaMs: number, now: number, random: () => number = Math.random,
): TripResult {
  let { riders, vips, tripEndTime, consecutive, trips } = state;
  // A save can hold more than the queue allows; let those customers be served.
  let waiting = Math.max(state.waiting, Math.min(p.maxQueue, state.waiting + p.customersPerSec * (deltaMs / 1000)));
  let earned = 0;
  let served = 0;
  let tripsCompleted = 0;
  let cascade = false;
  // Machines idle before this step can only leave at its start.
  let freeAt = now - deltaMs;

  for (let i = 0; i < MAX_TRIPS_PER_STEP; i++) {
    if (tripEndTime !== null) {
      if (now < tripEndTime) break;
      trips++;
      tripsCompleted++;
      let pay = (riders - vips + vips * p.vipPay) * p.payPerCustomer;
      for (const [chance, multiplier] of p.jackpots) if (random() < chance) pay *= multiplier;
      if (p.everyFifthDouble && trips % 5 === 0) pay *= 2;
      earned += pay;
      served += riders;
      cascade = random() < p.cascadeChance;
      // Start the next trip from when this one ended, not from this frame.
      freeAt = Math.max(freeAt, tripEndTime);
      riders = vips = 0;
      tripEndTime = null;
    }
    if (waiting < 1) {
      if (now - freeAt > IDLE_RESET_MS) consecutive = 0;
      break;
    }
    riders = Math.min(Math.floor(waiting), p.capacity);
    waiting -= riders;
    vips = countVips(riders, p.vipRate, random);
    let travel = p.travelMs;
    if (p.momentum) travel /= 1 + Math.min(0.5, consecutive * 0.05);
    let faster = 1;
    for (const [chance, multiplier] of p.fasterTrips) if (random() < chance) faster = Math.max(faster, multiplier);
    travel /= faster;
    if (cascade || random() < p.instantChance) travel = 0;
    consecutive++;
    tripEndTime = freeAt + p.boardingMs + travel;
  }

  return { waiting, riders, vips, tripEndTime, consecutive, trips, earned, served, tripsCompleted };
}

// Long-run average for a setup: offline pay, rewards and upgrade advice use this.
export function estimateIncome(p: TripParams & { waves?: { everyMs: number; count: number }[] }) {
  let travel = p.travelMs * (1 - p.instantChance) * (1 - p.cascadeChance);
  for (const [chance, multiplier] of p.fasterTrips) travel *= 1 - chance + chance / multiplier;
  if (p.momentum) travel /= 1.5;
  const maxTripsPerSec = 1000 / Math.max(1, p.boardingMs + travel);
  const machinesPerSec = Math.min(p.capacity, p.maxQueue) * maxTripsPerSec;
  let customersPerSec = p.customersPerSec;
  for (const w of p.waves ?? []) customersPerSec += Math.min(w.count, p.maxQueue) / (w.everyMs / 1000);
  let pay = p.payPerCustomer * (1 + p.vipRate * (p.vipPay - 1));
  for (const [chance, multiplier] of p.jackpots) pay *= 1 + chance * (multiplier - 1);
  if (p.everyFifthDouble) pay *= 1.2;
  return {
    perSec: Math.min(customersPerSec, machinesPerSec) * pay,
    // Trips leave with whoever is there, so few customers means small trips.
    tripsPerSec: Math.min(customersPerSec, maxTripsPerSec),
    limitedBy: customersPerSec < machinesPerSec ? "customers" as const : "machines" as const,
  };
}
