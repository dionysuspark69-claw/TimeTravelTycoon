import { beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { Moves, type MoveIndex } from "@/living/person";
import { Actor, Cast, LINE } from "@/living/cast";
import { ERAS } from "@/living/eras";
import { Quaternion, Vector3 } from "three";
import index from "@/assets/living/shared/moves.json";

const data = readFileSync("client/src/assets/living/shared/moves.bin");
const moves = new Moves(index as unknown as MoveIndex, data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer);
const body = () => ({ fade: { value: 0 }, stepLength: 0.95, setVisible: vi.fn(), pose: vi.fn() });
const camera = new Vector3(0, 2, 14);

function run(cast: Cast, seconds: number) {
  for (let i = 0; i < seconds * 30; i++) { cast.tick(1 / 30); for (const a of cast.actors) a.update(1 / 30, 0, null, cast.actors, camera); }
}
const makeCast = () => new Cast(Array.from({ length: 8 }, () => new Actor(body() as never, { idle: "normal", walk: "walk", cheer: "wave" }, moves)));

describe("recorded movement", () => {
  it.each(Object.keys(index.clips))("%s never jumps, even where it repeats", (name) => {
    const a = new Quaternion(), b = new Quaternion(), end = moves.length(name) * 2.5;
    let worst = 0;
    for (let t = 0; t < end; t += 1 / 60) for (const bone of [0, 5, 7, 14]) worst = Math.max(worst, moves.rotation(name, t, false, bone, a).angleTo(moves.rotation(name, t + 1 / 60, false, bone, b)));
    expect(worst).toBeLessThan(0.45);
  });
});

describe("the queue", () => {
  let cast: Cast;
  beforeEach(() => { cast = makeCast(); cast.fill(5, true); });

  it("boards the front of the line and closes the gap", () => {
    run(cast, cast.board(3) + 0.5);
    expect(cast.line.filter(Boolean)).toHaveLength(2);
    expect(cast.actors.filter((a) => a.role === "off")).toHaveLength(6);
    cast.closeRanks();
    cast.fill(5);
    run(cast, 14);
    cast.line.forEach((a, i) => { expect(a!.x).toBeCloseTo(LINE[i].x, 1); expect(a!.z).toBeCloseTo(LINE[i].z, 1); });
  });

  it("keeps everyone accounted for over many trips", () => {
    for (let trip = 0; trip < 12; trip++) {
      run(cast, cast.board(3) + 1);
      cast.closeRanks();
      cast.fill(5);
      cast.arrive();
      run(cast, 9);
      const spots = cast.line.filter(Boolean);
      expect(new Set(spots).size).toBe(spots.length);
      expect(spots.length).toBeGreaterThanOrEqual(4);
    }
    run(cast, 15);
    expect(cast.actors.filter((a) => a.role !== "off" && a.role !== "line")).toHaveLength(0);
  });
});

describe.each(Object.entries(ERAS))("living %s", (name, era) => {
  const root = "client/src/assets/living/";

  it("has every picture, person and animal it asks for", () => {
    for (const layer of era.layers) expect(existsSync(`${root}${name}/${layer.file}`), layer.file).toBe(true);
    for (const creature of era.creatures) expect(existsSync(`${root}${creature.shared ? "shared" : name}/${creature.file}.glb`), creature.file).toBe(true);
    for (const person of era.people) expect(existsSync(`${root}people/${person.model}.glb`), person.model).toBe(true);
  });

  it("has a crowd of eight different people who only use recorded moves", () => {
    expect(new Set(era.people.map((p) => p.model)).size).toBe(8);
    for (const { habit } of era.people) for (const move of [habit.idle, habit.walk, habit.cheer]) expect(Object.keys(index.clips)).toContain(move);
  });
});
