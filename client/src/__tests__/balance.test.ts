import { describe, expect, it, vi } from "vitest";
import { getEraCost, getPrestigeMultiplier, getPrestigePoints, getPrestigeRequirements } from "../lib/balance";
import { TIME_PERIODS, useIdleGame } from "../lib/stores/useIdleGame";
import { useManagers } from "../lib/stores/useManagers";
import { useMissions } from "../lib/stores/useMissions";
import { useManagerPerks } from "../lib/stores/useManagerPerks";
import { analyzeEconomy } from "../lib/useEconomyEngine";
import { resetLocalProgress } from "../lib/localSave";

vi.mock("sonner", () => ({ toast: Object.assign(() => {}, { success: () => {}, error: () => {}, info: () => {}, message: () => {} }) }));

describe("eras", () => {
  it("each cost more than the one before", () => {
    TIME_PERIODS.forEach((t, i) => {
      expect(t.unlockCost).toBe(getEraCost(i));
      if (i > 0) expect(t.unlockCost).toBeGreaterThan(TIME_PERIODS[i - 1].unlockCost);
    });
  });

  it("each earn more than every era before them", () => {
    let most = 0;
    for (const t of TIME_PERIODS) {
      const trait = t.specialTrait?.id === "high_value" || t.specialTrait?.id === "busy_hub" ? 1.25 : 1;
      const worth = t.baseFare * t.revenueModifier * t.customerGenModifier * trait;
      expect(worth, t.name).toBeGreaterThan(most * 1.05);
      most = worth;
    }
  });
});

describe("prestige", () => {
  it("asks for more and pays more each time", () => {
    for (let n = 0; n < 40; n++) {
      const now = getPrestigeRequirements(n), next = getPrestigeRequirements(n + 1);
      expect(next.earnReq / now.earnReq).toBeCloseTo(6, 0);
      expect(getPrestigePoints(next.earnReq, n + 1)).toBeGreaterThan(getPrestigePoints(now.earnReq, n) * 3.5);
    }
    expect(getPrestigeMultiplier(getPrestigePoints(getPrestigeRequirements(0).earnReq, 0))).toBe(4);
  });

  it("does not run away when someone earns far past the goal", () => {
    const { earnReq } = getPrestigeRequirements(0);
    expect(getPrestigePoints(earnReq * 1000, 0)).toBeGreaterThan(getPrestigePoints(earnReq, 0));
    expect(getPrestigePoints(earnReq * 1000, 0)).toBeLessThan(getPrestigePoints(earnReq, 0) * 10);
    expect(getPrestigePoints(0, 0)).toBe(1);
    expect(Number.isFinite(getPrestigePoints(1e300, 100000))).toBe(true);
  });
});

// Someone who looks every 10 seconds and buys whatever the game recommends.
it("the first hour goes at the intended pace", () => {
  localStorage.clear();
  resetLocalProgress();
  let seed = 1;
  vi.spyOn(Math, "random").mockImplementation(() => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646);
  let now = 1.8e12;
  vi.spyOn(Date, "now").mockImplementation(() => now);
  const g = () => useIdleGame.getState();
  useIdleGame.setState({ lastPlayTime: now });
  useMissions.getState().initializeMissions();
  const BUY: Record<string, () => boolean> = {
    timeMachine: () => g().upgradeTimeMachine(1), capacity: () => g().upgradeCapacity(1), speed: () => g().upgradeSpeed(1),
    customerRate: () => g().upgradeCustomerRate(1), buyMachine: () => g().buyTimeMachine(1), queueSize: () => g().upgradeQueueSize(1),
    boardingSpeed: () => g().upgradeBoardingSpeed(1), autoDispatch: () => g().upgradeAutoDispatch(1),
    vipChance: () => g().upgradeVipChance(1), eraExpertise: () => g().upgradeEraExpertise(1),
  };
  const opened: number[] = [];
  for (let second = 0.5; second <= 3600; second += 0.5) {
    now += 500;
    g().update(500);
    useMissions.getState().checkProgress();
    if (second % 10) continue;
    const next = TIME_PERIODS.find((t) => !g().unlockedDestinations.includes(t.id))!;
    if (g().unlockDestination(next.id)) opened.push(second / 60);
    for (let i = 0; i < 10; i++) {
      const { bestOfAll } = analyzeEconomy(g());
      const bought = bestOfAll.startsWith("manager:")
        ? useManagers.getState().upgradeManager(bestOfAll.slice(8), g().chronocoins, g().spendChronocoins)
        : BUY[bestOfAll]();
      useManagerPerks.getState().setPendingChoice(null);
      if (!bought) break;
    }
  }
  vi.restoreAllMocks();
  expect(opened[0]).toBeGreaterThan(0.5);
  expect(opened[0]).toBeLessThan(4); // the second era comes quickly
  expect(opened.length).toBeGreaterThanOrEqual(4);
  expect(opened.length).toBeLessThanOrEqual(9); // but an hour doesn't get through many
  expect(g().prestigeLevel).toBe(0);
}, 60000);
