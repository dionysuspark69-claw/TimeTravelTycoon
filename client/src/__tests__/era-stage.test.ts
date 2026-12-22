import { describe, expect, it } from "vitest";
import { ERA_ART, stageLayout } from "@/lib/eraArt";
import { TIME_PERIODS } from "@/lib/stores/useIdleGame";

const boxes = [[1280, 480], [1920, 648], [1366, 390], [820, 708], [390, 422], [360, 320], [2560, 600]];

describe("era scenes", () => {
  it("only lists real destinations", () => {
    const ids = TIME_PERIODS.map((p) => p.id);
    for (const id of Object.keys(ERA_ART)) expect(ids).toContain(id);
  });

  it.each(boxes)("fills a %i × %i box and keeps the machine and first passenger in view", (w, h) => {
    const s = stageLayout(w, h);
    expect(s.left).toBeLessThanOrEqual(0);
    expect(s.top).toBeLessThanOrEqual(0);
    expect(s.left + s.width).toBeGreaterThanOrEqual(w - 0.01);
    expect(s.top + s.height).toBeGreaterThanOrEqual(h - 0.01);
    expect(s.left + s.width * 0.568).toBeLessThanOrEqual(w);
    expect(s.left + s.width * 0.35).toBeGreaterThanOrEqual(0);
    expect(s.top + s.height * 0.7).toBeLessThanOrEqual(h);
  });
});
