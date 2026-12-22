import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// The ad script sets "height: auto !important" on every element around an ad (the shell and the menu included).
describe("layout around ads", () => {
  const css = readFileSync("client/src/index.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = (selector: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === selector).map((m) => m[2]);

  it("pins the game to the screen without relying on a height", () => {
    const pinned = [...rules(".game-shell"), ...rules(".living")].filter((r) => /position:\s*fixed/.test(r) && /inset:/.test(r));
    expect(pinned).toHaveLength(2);
    for (const r of [...rules(".game-shell"), ...rules(".living")]) expect(r).not.toMatch(/(^|[;\s])height:/);
  });

  it("doesn't size the menu's inner boxes by height", () => {
    expect(readFileSync("client/src/components/UpgradePanel.tsx", "utf8")).not.toMatch(/<Tabs [^>]*h-full/);
  });
});
