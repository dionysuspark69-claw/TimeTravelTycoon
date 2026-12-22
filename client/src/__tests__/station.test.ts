import { describe, expect, it } from "vitest";
import { ERA_ART } from "@/lib/eraArt";
import { machineImage, nextStationStep, personImage, pieceImage, stationPieces } from "@/lib/station";

const start = { capacity: 1, machines: 1, managers: 0, level: 1, customers: 1 };

describe("growing station", () => {
  it("starts with nothing built", () => expect(stationPieces(start)).toEqual([]));

  it("adds a piece when its upgrade is bought", () => {
    expect(stationPieces({ ...start, managers: 1 })).toEqual(["booth"]);
    expect(stationPieces({ ...start, machines: 5 })).toEqual(["gate2", "gate3"]);
  });

  it("swaps early pieces for better ones", () => {
    const all = stationPieces({ capacity: 99, machines: 99, managers: 99, level: 99, customers: 99 });
    expect(all).toEqual(["stone", "gate2", "gate3", "booth", "arch", "shelter"]);
    for (const [era, { night = false }] of Object.entries(ERA_ART)) {
      for (const piece of all) expect(pieceImage(piece, era, night), `${era} ${piece}`).toBeTruthy();
      for (const size of ["main", "gate"] as const) expect(machineImage(size, night)).toBeTruthy();
    }
  });

  it("says what comes next", () => {
    expect(nextStationStep("level", 5)?.name).toBe("a clock arch");
    expect(nextStationStep("level", 20)).toBeUndefined();
  });

  it("never shows the same person twice, and everyone has a picture", () => {
    for (const { crew, people } of Object.values(ERA_ART)) {
      const used = [crew.seller, crew.guard, ...crew.extras, ...people];
      expect(new Set(used).size).toBe(used.length);
      for (const name of used) expect(personImage(name)).toBeTruthy();
    }
  });
});
