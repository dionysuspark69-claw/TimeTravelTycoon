// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pg-proxy";
import type { Server } from "http";

// Runs the real Express app against an in-memory Postgres.
const h = vi.hoisted(() => ({ db: null as any, delay: 0, sessionsDown: false }));
vi.mock("../db", () => ({
  get db() { return h.db; },
  rawQuery: async (text: string, params: any[]) => {
    if (h.sessionsDown) throw new Error("connection lost");
    return pg.query(text, params);
  },
}));

let base = "";
let pg: PGlite;
let server: Server;
let googleStrategy: any;
const HTTPS = { "X-Forwarded-Proto": "https" };

beforeAll(async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("DATABASE_URL", "postgres://mocked"); // selects the database session store
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("SESSION_SECRET", "test");
  vi.stubEnv("GOOGLE_CLIENT_ID", "id");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
  pg = new PGlite();
  await pg.exec(`
    create table users(id serial primary key, google_id text unique, replit_user_id text unique, email text, username text not null unique, password text, created_at timestamp not null default now());
    create table game_saves(id serial primary key, user_id int not null references users(id), game_state jsonb not null, last_updated timestamp not null default now(), created_at timestamp not null default now());
    create table leaderboard_entries(id serial primary key, user_id int not null unique references users(id), username text not null, total_earned text not null default '0', total_trips_completed int not null default 0, total_customers_served int not null default 0, prestige_level int not null default 0, time_machine_count int not null default 1, unlocked_destinations_count int not null default 1, updated_at timestamp not null default now());`);
  const asText = (x: string) => x;
  h.db = drizzle(async (query, params, method) => {
    if (h.delay) await new Promise((r) => setTimeout(r, h.delay));
    const result = await pg.query(query, params as any[], {
      rowMode: method === "all" ? "array" : "object",
      parsers: { 1114: asText, 3802: asText },
    });
    return { rows: result.rows as any[] };
  });
  googleStrategy = ((await import("../passport-config")).default as any)._strategies.google;
  const app = await (await import("../app")).buildApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => { base = `http://127.0.0.1:${(server.address() as any).port}`; resolve(); });
  });
}, 60_000);

afterAll(async () => {
  server?.close();
  await pg?.close();
  vi.unstubAllEnvs();
});

let nextIp = 1;
async function login(username: string) {
  const response = await fetch(`${base}/auth/username`, {
    method: "POST",
    headers: { ...HTTPS, "X-Forwarded-For": `10.0.0.${nextIp++}`, "Content-Type": "application/json" },
    body: JSON.stringify({ username, password: "password1" }),
  });
  const setCookie = response.headers.get("set-cookie") ?? "";
  const cookie = setCookie.split(";")[0];
  const ip = `10.1.0.${nextIp++}`;
  const post = (path: string, body: any = {}, headers: any = {}) => fetch(base + path, {
    method: "POST",
    headers: { ...HTTPS, "X-Forwarded-For": ip, cookie, "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  const get = (path: string) => fetch(base + path, { headers: { ...HTTPS, cookie } });
  return {
    status: response.status,
    user: (await response.json()).user,
    setCookie,
    post,
    get,
    save: (gameState: any, extra: any = {}) => post("/api/save", { gameState, ...extra }),
    load: async () => (await get("/api/load")).json(),
  };
}
const board = async (category = "totalEarned") => {
  const response = await fetch(`${base}/api/leaderboard/${category}`);
  return { status: response.status, entries: (await response.json()).entries as any[] };
};

describe("sessions", () => {
  it("recovers as soon as the database does, and keeps players signed in", async () => {
    // First, so this also covers losing the connection before the table exists.
    h.sessionsDown = true;
    expect((await login("early")).status).toBe(500);
    h.sessionsDown = false;

    const p = await login("session");
    expect(p.status).toBe(200);
    expect((await pg.query("select 1 from session where sess->'passport'->>'user' = $1", [String(p.user.id)])).rows).toHaveLength(1);
    h.sessionsDown = true;
    expect((await p.get("/api/auth/user")).status).toBe(500);
    h.sessionsDown = false;
    expect((await p.get("/api/auth/user")).status).toBe(200);

    expect((await p.post("/api/auth/logout")).status).toBe(200);
    expect((await p.get("/api/auth/user")).status).toBe(401);
  });
});

describe("saving", () => {
  it("round-trips game and profile together and never exposes bookkeeping", async () => {
    const p = await login("roundtrip");
    expect((await p.get("/api/load")).status).toBe(404);
    const saved = await (await p.save({ totalEarned: 5, vipChance: 12 }, { profileState: { managers: { a: 2 } }, baseRevision: 0 })).json();
    const loaded = await p.load();
    expect(loaded.gameState).toEqual({ totalEarned: 5, vipChance: 12 });
    expect(loaded.profileState).toEqual({ managers: { a: 2 } });
    expect(loaded.revision).toBe(saved.revision);
  });

  it("refuses a save based on an old revision", async () => {
    const p = await login("stale");
    const { revision } = await (await p.save({ totalEarned: 10 }, { baseRevision: 0 })).json();
    expect((await p.save({ totalEarned: 20 }, { baseRevision: revision })).status).toBe(200);
    // A second device, still at the first revision, even with more earned.
    expect((await p.save({ totalEarned: 30 }, { baseRevision: revision })).status).toBe(409);
    expect((await p.load()).gameState.totalEarned).toBe(20);
  });

  it("refuses to go backwards, even from a page without revisions", async () => {
    const p = await login("backwards");
    await p.save({ totalEarned: 2e9, prestigeLevel: 5 });
    expect((await p.save({ totalEarned: 0, prestigeLevel: 6 })).status).toBe(200);
    expect((await p.save({ totalEarned: 2e9, prestigeLevel: 5 })).status).toBe(409);
    expect((await p.save({ totalEarned: 0, prestigeLevel: 0 })).status).toBe(409);
    expect((await p.load()).gameState.prestigeLevel).toBe(6);
  });

  it("loses nothing when game and profile saves overlap", async () => {
    const p = await login("overlap");
    h.delay = 5;
    try {
      for (let i = 1; i <= 6; i++) {
        const results = await Promise.all([
          p.save({ totalEarned: i }),
          p.post("/api/save-profile", { profileState: { managers: { a: i } } }),
        ]);
        expect(results.map((r) => r.status)).toEqual([200, 200]);
        const { gameState, profileState } = await p.load();
        expect([gameState.totalEarned, profileState.managers.a]).toEqual([i, i]);
      }
    } finally {
      h.delay = 0;
    }
  });

  it("rejects malformed progress", async () => {
    const p = await login("malformed");
    for (const bad of [{}, { totalEarned: "abc" }, { totalEarned: -1 }, { totalEarned: 1, prestigeLevel: "9" }, { totalEarned: 1, unlockedDestinations: [1] }, []]) {
      expect((await p.save(bad)).status).toBe(400);
    }
    expect((await p.save({ totalEarned: 1, coinsPerSecond: null })).status).toBe(200);
  });
});

describe("leaderboard", () => {
  it("survives junk rows and counters beyond 32 bits", async () => {
    const top = await login("bignumbers");
    const junk = await login("junk");
    expect((await top.save({ totalEarned: 1e21, totalCustomersServed: 3e9 })).status).toBe(200);
    for (const text of ["abc", "NaN", ""]) {
      await pg.query(`insert into leaderboard_entries(user_id, username, total_earned) values ($1, 'junk', $2)
        on conflict (user_id) do update set total_earned = excluded.total_earned`, [junk.user.id, text]);
      const { status, entries } = await board();
      expect(status).toBe(200);
      expect(entries[0].username).toBe("bignumbers");
    }
    expect((await (await top.get("/api/leaderboard-ranks/me")).json()).ranks).toMatchObject({ totalEarned: 1, totalCustomersServed: 1 });
  });
});

describe("rescue", () => {
  it("needs a deliberate click, and never touches a save that has prestiged", async () => {
    const p = await login("rescued");
    await p.save({ totalEarned: 9e8, prestigeLevel: 0 });
    await p.save({ totalEarned: 0, prestigeLevel: 1, prestigePoints: 21 });
    expect((await p.post("/api/rescue")).status).toBe(409);
    expect((await p.load()).gameState.prestigePoints).toBe(21);

    const wiped = await login("wiped");
    await wiped.save({ totalEarned: 9e8 });
    await pg.query(`update game_saves set game_state = '{"totalEarned": 3}' where user_id = $1`, [wiped.user.id]);
    expect((await wiped.get("/api/rescue")).status).toBe(200);
    expect((await wiped.load()).gameState.totalEarned).toBe(3);
    expect((await wiped.post("/api/rescue")).status).toBe(200);
    expect((await wiped.load()).gameState.totalEarned).toBe(9e8);
  });
});

describe("accounts", () => {
  it("refuses requests sent by other websites", async () => {
    const p = await login("csrf");
    expect(p.setCookie).toMatch(/SameSite=Lax/i);
    expect((await p.post("/api/auth/logout", {}, { origin: "https://evil.example" })).status).toBe(403);
    expect((await p.post("/api/auth/logout", {}, { origin: "null" })).status).toBe(403);
    expect((await p.save({ totalEarned: 1 }, {})).status).toBe(200);
    expect((await p.post("/api/save", { gameState: { totalEarned: 2 } }, { origin: base })).status).toBe(200);
  });

  it("gives Google players with a taken name their own account", async () => {
    const signIn = (id: string, displayName: string) => new Promise<any>((resolve, reject) =>
      googleStrategy._verify("", "", { id, displayName, emails: [] }, (error: any, user: any) => (error ? reject(error) : resolve(user))));
    const [a, b] = [await signIn("g1", "John Smith"), await signIn("g2", "john smith")];
    expect(b.id).not.toBe(a.id);
    expect(b.username).toMatch(/^john smith \d{4}$/);
    expect((await signIn("g1", "Renamed")).id).toBe(a.id);
  });

  it("completes Google sign-in only in the browser that started it", async () => {
    const start = async () => {
      const response = await fetch(`${base}/auth/google`, { redirect: "manual", headers: { ...HTTPS, "X-Forwarded-For": `10.2.0.${nextIp++}` } });
      return {
        cookie: response.headers.get("set-cookie")!.split(";")[0],
        state: new URL(response.headers.get("location")!).searchParams.get("state")!,
      };
    };
    const finish = (cookie: string, state: string) =>
      fetch(`${base}/auth/google/callback?code=x&state=${encodeURIComponent(state)}`, { redirect: "manual", headers: { ...HTTPS, cookie } });
    googleStrategy._oauth2.getOAuthAccessToken = (_code: string, _params: any, done: any) => done(null, "token", "", {});
    googleStrategy.userProfile = (_token: string, done: any) => done(null, { id: "g3", displayName: "Oauth", emails: [] });

    const unlucky = await start();
    const accept = googleStrategy._oauth2.getOAuthAccessToken;
    googleStrategy._oauth2.getOAuthAccessToken = (_code: string, _params: any, done: any) => done({ statusCode: 400, data: "{}" });
    expect((await finish(unlucky.cookie, unlucky.state)).headers.get("location")).toBe("/?signin=failed");
    googleStrategy._oauth2.getOAuthAccessToken = accept;

    const [mine, attacker] = [await start(), await start()];
    const forged = await finish(mine.cookie, attacker.state);
    const forgedCookie = forged.headers.get("set-cookie")?.split(";")[0] ?? mine.cookie;
    expect((await fetch(`${base}/api/auth/user`, { headers: { ...HTTPS, cookie: forgedCookie } })).status).toBe(401);

    const ok = await finish(attacker.cookie, attacker.state);
    expect(ok.headers.get("location")).toBe("/");
    const cookie = ok.headers.get("set-cookie")!.split(";")[0];
    expect((await (await fetch(`${base}/api/auth/user`, { headers: { ...HTTPS, cookie } })).json()).username).toBe("Oauth");
  });

  it("treats names as case-insensitive and deleted users as signed out", async () => {
    const p = await login("CaseTest");
    expect((await login("casetest")).user.id).toBe(p.user.id);
    await pg.query("delete from users where id = $1", [p.user.id]);
    expect((await p.get("/api/auth/user")).status).toBe(401);
  });
});
