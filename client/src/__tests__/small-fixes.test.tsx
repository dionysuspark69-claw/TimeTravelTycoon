import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { coachStep } from "../lib/coach";
import { useAdBoosts } from "../lib/stores/useAdBoosts";
import { useIdleGame } from "../lib/stores/useIdleGame";
import { useMenu } from "../lib/stores/useMenu";
import { PrestigeDialog } from "../components/PrestigeDialog";
import { PrestigeTutorial } from "../components/PrestigeTutorial";
import { LeaderboardPanel } from "../components/LeaderboardPanel";
import { OfflineEarningsDialog } from "../components/OfflineEarningsDialog";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
const show = (ui: React.ReactNode) => act(async () => { root.render(ui); });
const button = (text: string) => Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.includes(text))!;
const press = (text: string) => act(async () => { button(text).click(); });
const text = () => document.body.textContent ?? "";

beforeEach(() => {
  localStorage.clear();
  const host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("tutorial", () => {
  it("moves on only when the player has done each step", () => {
    expect(coachStep({ trips: 0, upgradesBought: 0, travelOpened: false })).toBe("trip");
    expect(coachStep({ trips: 1, upgradesBought: 0, travelOpened: true })).toBe("upgrade");
    expect(coachStep({ trips: 1, upgradesBought: 1, travelOpened: false })).toBe("travel");
    expect(coachStep({ trips: 1, upgradesBought: 1, travelOpened: true })).toBe("done");
  });
});

describe("free boosts", () => {
  it("start at once, can't be stacked, and can start again when they end", () => {
    vi.useFakeTimers();
    const b = useAdBoosts.getState();
    expect(b.startBoost("revenue")).toBe(true);
    expect(b.getRevenueMultiplier()).toBe(2);
    expect(b.startBoost("revenue")).toBe(false);
    vi.advanceTimersByTime(5 * 60 * 1000);
    expect(b.getRevenueMultiplier()).toBe(1);
    b.update(0);
    expect(useAdBoosts.getState().activeBoosts).toEqual([]);
    expect(b.startBoost("revenue")).toBe(true);
  });
});

describe("prestige", () => {
  const ready = { totalEarned: 1.2e14, chronocoins: 1e6, timeMachineLevel: 35, timeMachineCount: 5, prestigeLevel: 0, prestigePoints: 0, prestigeTutorialShown: false, _pendingOfflineEarnings: 0 };

  it("needs a second, separate yes", async () => {
    useIdleGame.setState(ready);
    useMenu.setState({ prestigeOpen: true });
    await show(<PrestigeDialog />);
    await press("Prestige for x4 income");
    expect(useIdleGame.getState().prestigeLevel).toBe(0);
    expect(text()).toContain("can't be undone");
    await press("Keep playing");
    expect(useIdleGame.getState().prestigeLevel).toBe(0);
    await press("Prestige for x4 income");
    await press("Yes, start over");
    expect(useIdleGame.getState()).toMatchObject({ prestigeLevel: 1, prestigePoints: 30, chronocoins: 0 });
  });

  it("keeps what the window says it keeps", () => {
    const kept = { artifactScanner: 4, offlineInfra: 5, eraExpertise: 6 };
    useIdleGame.setState({ ...ready, ...kept, queueSize: 9, boardingSpeed: 9, vipChance: 9, autoDispatch: 9 });
    useIdleGame.getState().prestige();
    expect(useIdleGame.getState()).toMatchObject({ ...kept, queueSize: 1, boardingSpeed: 1, vipChance: 1, autoDispatch: 1 });
  });

  it("introduces itself once without resetting anything", async () => {
    vi.useFakeTimers();
    useIdleGame.setState(ready);
    useMenu.setState({ prestigeOpen: false });
    await show(<PrestigeTutorial />);
    await act(async () => { vi.advanceTimersByTime(1100); });
    expect(useMenu.getState().prestigeOpen).toBe(true);
    expect(useIdleGame.getState()).toMatchObject({ prestigeLevel: 0, prestigeTutorialShown: true });
  });
});

describe("welcome back", () => {
  it("pays the doubled amount exactly once", async () => {
    useIdleGame.setState({ chronocoins: 10, _pendingOfflineEarnings: 500, lastPlayTime: Date.now() });
    await show(<OfflineEarningsDialog />);
    await press("Collect");
    expect(useIdleGame.getState()).toMatchObject({ chronocoins: 1010, _pendingOfflineEarnings: 0 });
  });
});

describe("leaderboard", () => {
  it("says when it can't load, and recovers", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const reply = vi.fn().mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValue({ ok: true, json: async () => ({ entries: [] }) });
    vi.stubGlobal("fetch", reply);
    await show(<LeaderboardPanel />);
    expect(text()).toContain("didn't load");
    expect(text()).not.toContain("No players yet");
    await press("Try again");
    expect(text()).toContain("No players yet");
  });
});
