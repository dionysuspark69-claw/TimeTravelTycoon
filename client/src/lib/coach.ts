export type CoachStep = "trip" | "upgrade" | "travel" | "done";
export const COACH_STEPS: CoachStep[] = ["trip", "upgrade", "travel", "done"];

/** The first thing a new player hasn't done yet. */
export function coachStep(p: { trips: number; upgradesBought: number; travelOpened: boolean }): CoachStep {
  if (p.trips < 1) return "trip";
  if (p.upgradesBought < 1) return "upgrade";
  return p.travelOpened ? "done" : "travel";
}

export function upgradesBought(s: {
  timeMachineLevel: number; timeMachineCapacity: number; timeMachineSpeed: number;
  timeMachineCount: number; customerGenerationRate: number;
}): number {
  return s.timeMachineLevel + s.timeMachineCapacity + s.timeMachineSpeed + s.timeMachineCount + s.customerGenerationRate - 5;
}
