import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { validateAndSanitizeGameState } from "../lib/savevalidation";

// A stand-in for the save API that behaves like the real one.
function fakeServer(initial: Record<number, any> = {}) {
  const rows: Record<number, { game: any; profile: any; revision: number }> = { ...initial };
  const api = { rows, user: 1, down: false, saves: 0 };
  const reply = (status: number, body: any) => ({ status, ok: status < 400, json: async () => body });
  vi.stubGlobal("fetch", async (url: string, init: any = {}) => {
    if (api.down) throw new TypeError("offline");
    const row = rows[api.user];
    if (url === "/api/load") {
      return row ? reply(200, { gameState: row.game, profileState: row.profile, revision: row.revision }) : reply(404, {});
    }
    if (url === "/api/save") {
      const { gameState, profileState, baseRevision } = JSON.parse(init.body);
      if (row && baseRevision !== row.revision) return reply(409, {});
      api.saves++;
      rows[api.user] = { game: gameState, profile: profileState, revision: (row?.revision ?? 0) + 1 };
      return reply(200, { revision: rows[api.user].revision });
    }
    return reply(200, {});
  });
  return api;
}

async function boot() {
  vi.resetModules();
  const { useIdleGame } = await import("../lib/stores/useIdleGame");
  const { useManagers } = await import("../lib/stores/useManagers");
  const { useSaveState } = await import("../lib/stores/useSaveState");
  const { getLocalOwner, resetLocalProgress } = await import("../lib/localSave");
  return { game: useIdleGame, managers: useManagers, save: () => useSaveState.getState(), getLocalOwner, resetLocalProgress };
}

const row = (game: any, managers: any = {}, revision = 7) => ({ game, profile: { managers }, revision });

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("account sync", () => {
  it("loads the account's progress on a new device, replacing every profile field", async () => {
    fakeServer({ 1: row({ totalEarned: 500, vipChance: 12 }, { a: 3 }) });
    const g = await boot();
    g.managers.setState({ managers: { leftover: 9 } });
    await g.save().sync(1);
    expect(g.game.getState()).toMatchObject({ totalEarned: 500, vipChance: 12 });
    expect(g.managers.getState().managers).toEqual({ a: 3 });
  });

  it("never saves until the account has been read", async () => {
    const api = fakeServer({ 1: row({ totalEarned: 500 }) });
    const g = await boot();
    api.down = true;
    await g.save().sync(1);
    expect(g.save().synced).toBe(false);
    api.down = false;
    expect(await g.save().saveGame()).toBe(false);
    expect(api.saves).toBe(0);
    await g.save().sync(1);
    expect(g.game.getState().totalEarned).toBe(500);
  });

  it("picks up newer progress from another device instead of overwriting it", async () => {
    const api = fakeServer();
    const g = await boot();
    await g.save().sync(1);
    g.game.setState({ totalEarned: 100 });
    expect(await g.save().saveGame()).toBe(true);
    api.rows[1] = row({ totalEarned: 900 }, {}, 50);
    expect(await g.save().saveGame()).toBe(true);
    expect(g.game.getState().totalEarned).toBe(900);

    // And the other way round: this device is further ahead, so it wins.
    api.rows[1] = row({ totalEarned: 950 }, {}, 60);
    g.game.setState({ totalEarned: 1000 });
    expect(await g.save().saveGame()).toBe(true);
    expect(api.rows[1].game.totalEarned).toBe(1000);
  });

  it("keeps two accounts on one computer apart", async () => {
    const api = fakeServer({ 2: row({ totalEarned: 5 }) });
    let g = await boot();
    await g.save().sync(1);
    g.game.setState({ totalEarned: 1e6 });

    // Player 1's sign-in expires, and player 2 signs in here.
    api.user = 2;
    g = await boot();
    expect(g.game.getState().totalEarned).toBe(1e6);
    await g.save().sync(2);
    expect(g.game.getState().totalEarned).toBe(5);
    expect(g.getLocalOwner()).toBe(2);
    await g.save().saveGame();
    expect(api.rows[2].game.totalEarned).toBe(5);

    // Player 1 gets their unsaved progress back.
    api.user = 1;
    g = await boot();
    await g.save().sync(1);
    expect(g.game.getState().totalEarned).toBe(1e6);
  });

  it("keeps guest progress when creating an account", async () => {
    const api = fakeServer();
    const g = await boot();
    g.game.setState({ totalEarned: 42 });
    await g.save().sync(1);
    await g.save().saveGame();
    expect(api.rows[1].game.totalEarned).toBe(42);
  });

  it("clears progress for the next person on reset", async () => {
    fakeServer();
    let g = await boot();
    g.game.setState({ totalEarned: 42, prestigeLevel: 3 });
    g.managers.setState({ managers: { a: 1 } });
    g.resetLocalProgress();
    g = await boot();
    expect(g.game.getState()).toMatchObject({ totalEarned: 0, prestigeLevel: 0 });
    expect(g.managers.getState().managers).toEqual({});
  });
});

describe("damaged saves", () => {
  it("keeps high upgrade levels", () => {
    expect(validateAndSanitizeGameState({ vipChance: 40, timeMachineLevel: 5000 })).toMatchObject({ vipChance: 40, timeMachineLevel: 5000 });
  });

  it("uses the same defaults as a new game", async () => {
    const { game } = await boot();
    const { lastPlayTime, ...defaults } = validateAndSanitizeGameState({}) as any;
    expect(game.getState()).toMatchObject(defaults);
  });

  it("repairs a corrupt browser save on load", async () => {
    localStorage.setItem("chronotransit-idle-game", JSON.stringify({
      version: 2,
      state: { chronocoins: null, totalEarned: 77, timeMachineLevel: "x", unlockedDestinations: ["egypt", "nowhere"], currentDestination: "nowhere" },
    }));
    const { game } = await boot();
    expect(game.getState()).toMatchObject({ chronocoins: 0, totalEarned: 77, timeMachineLevel: 1, unlockedDestinations: ["egypt"], currentDestination: "egypt" });
  });
});
