import { describe, it, expect, beforeEach } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MissionsPanel } from "../components/MissionsPanel";
import { useMissions } from "../lib/stores/useMissions";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const EXPIRED = () => Date.now() - 31 * 60 * 1000;

describe("expired mission streak", () => {
  beforeEach(() => {
    localStorage.clear();
    useMissions.setState({ missions: [], missionStreak: 0, lastMissionCompletedAt: 0 });
  });

  it("does not publish again once the streak is already zero", () => {
    useMissions.setState({ missionStreak: 0, lastMissionCompletedAt: EXPIRED() });
    let publishes = 0;
    const unsubscribe = useMissions.subscribe(() => { publishes++; });
    useMissions.getState().updateStreak();
    useMissions.getState().getStreakBonus();
    unsubscribe();
    expect(publishes).toBe(0);
  });

  it("gives no bonus for an expired streak", () => {
    useMissions.setState({ missionStreak: 4, lastMissionCompletedAt: EXPIRED() });
    expect(useMissions.getState().getStreakBonus()).toEqual({ revenueBonus: 0, speedBonus: 0 });
  });

  it("keeps the bonus while the streak is live", () => {
    useMissions.setState({ missionStreak: 4, lastMissionCompletedAt: Date.now() - 60_000 });
    expect(useMissions.getState().getStreakBonus().revenueBonus).toBeCloseTo(0.2);
  });

  it("renders the missions panel without an update loop", () => {
    useMissions.setState({ missionStreak: 2, lastMissionCompletedAt: EXPIRED() });
    const host = document.createElement("div");
    const root = createRoot(host);
    act(() => root.render(<MissionsPanel />));
    expect(host.textContent).toContain("Missions");
    act(() => root.unmount());
  });
});
