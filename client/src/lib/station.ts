import positions from "@/assets/station/positions.json";

// Pieces of the station that appear as the player upgrades.
export type StationPiece = Exclude<keyof typeof positions, `machine-${string}`>;
export type StationUpgrade = "capacity" | "customers" | "level" | "machines" | "managers";

interface Step {
  at: number;
  piece?: StationPiece;
  name: string;
  // Takes the place of the step before it.
  replaces?: boolean;
}

export const STATION_STEPS: Record<StationUpgrade, Step[]> = {
  capacity: [
    { at: 3, piece: "wood", name: "a wooden platform" },
    { at: 12, piece: "stone", name: "a stone platform", replaces: true },
  ],
  machines: [
    { at: 2, piece: "gate2", name: "Gate 2" },
    { at: 3, piece: "gate3", name: "Gate 3" },
  ],
  managers: [
    { at: 1, piece: "booth", name: "a ticket booth" },
    { at: 3, name: "a platform guard" },
  ],
  level: [
    { at: 5, piece: "sign", name: "a sign" },
    { at: 20, piece: "arch", name: "a clock arch", replaces: true },
  ],
  customers: [
    { at: 4, piece: "rope", name: "a rope line" },
    { at: 12, piece: "shelter", name: "a covered queue", replaces: true },
  ],
};

/** The pieces to draw, back to front. */
export function stationPieces(levels: Record<StationUpgrade, number>): StationPiece[] {
  const pieces: StationPiece[] = [];
  for (const [upgrade, steps] of Object.entries(STATION_STEPS) as [StationUpgrade, Step[]][]) {
    const reached = steps.filter((s) => levels[upgrade] >= s.at);
    reached.forEach((step, i) => {
      if (step.piece && !reached[i + 1]?.replaces) pieces.push(step.piece);
    });
  }
  return pieces;
}

export function nextStationStep(upgrade: StationUpgrade, level: number): Step | undefined {
  return STATION_STEPS[upgrade].find((s) => level < s.at);
}

const images = import.meta.glob<string>("../assets/station/*-*.webp", { eager: true, query: "?url", import: "default" });

const image = (name: string) => images[`../assets/station/${name}.webp`];
const timeOfDay = (night: boolean) => (night ? "night" : "day");

/** The tent and the ticket booth are made from each era's own materials. */
export const pieceImage = (piece: StationPiece, era: string, night: boolean) =>
  image(`${piece === "shelter" || piece === "booth" ? era : timeOfDay(night)}-${piece}`);

export const machineImage = (size: "main" | "gate", night: boolean) => image(`${timeOfDay(night)}-machine-${size}`);

export const piecePosition = (piece: keyof typeof positions, moveRight = 0) => {
  const { left, top, width } = positions[piece];
  return { left: `${left + moveRight}%`, top: `${top}%`, width: `${width}%` };
};

const people = import.meta.glob<string>("../assets/people/*.webp", { eager: true, query: "?url", import: "default" });

export const personImage = (name: string) => people[`../assets/people/${name}.webp`];
