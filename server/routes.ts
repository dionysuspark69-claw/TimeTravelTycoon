import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { and, eq, desc, sql, asc } from "drizzle-orm";
import rateLimit from "express-rate-limit";
import passport from "./passport-config";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { isValidGameState, isValidStatePayload, leaderboardStats, mergeSave, isRegression, revisionOf, splitRow } from "./save-logic";
import { gameSaves, users, leaderboardEntries, type User } from "@shared/schema";

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { message: "Too many attempts, please try again later" },
  standardHeaders: true,
  legacyHeaders: false,
});

const saveLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { message: "Save rate limit exceeded" },
  standardHeaders: true,
  legacyHeaders: false,
});

declare global {
  namespace Express {
    interface User {
      id: number;
      googleId: string | null;
      replitUserId: string | null;
      email: string | null;
      username: string;
      createdAt: Date;
    }
  }
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ message: "Unauthorized" });
}

// Changing the live row always goes through here: the UPDATE only lands if the
// row is still at the revision we read, so two overlapping requests can never
// silently drop one another's data. The revision lives inside the JSON document,
// which keeps this free of schema migrations.
type RowChange = { next: any } | { reject: { status: number; body: any } };

// Nothing in the schema stops an account having two rows, so every reader and
// writer must pick the same one.
async function findSave(userId: number) {
  const [row] = await db.select().from(gameSaves)
    .where(eq(gameSaves.userId, userId)).orderBy(desc(gameSaves.lastUpdated), asc(gameSaves.id)).limit(1);
  return row;
}

async function changeSave(userId: number, change: (row: any | null) => RowChange) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const existing = await findSave(userId);
    const row = (existing?.gameState as any) ?? null;
    const result = change(row);
    if ("reject" in result) return result;

    if (existing) {
      const updated = await db.update(gameSaves)
        .set({ gameState: result.next, lastUpdated: new Date() })
        .where(and(
          eq(gameSaves.id, existing.id),
          sql`COALESCE((${gameSaves.gameState}->>'_rev')::bigint, 0) = ${revisionOf(row)}`,
        ))
        .returning({ id: gameSaves.id });
      if (updated.length > 0) return { saved: result.next };
    } else {
      // No unique constraint on user_id, so guard the first insert in SQL.
      const inserted: any = await db.execute(sql`
        INSERT INTO game_saves (user_id, game_state)
        SELECT ${userId}, ${JSON.stringify(result.next)}::jsonb
        WHERE NOT EXISTS (SELECT 1 FROM game_saves WHERE user_id = ${userId})
        RETURNING id`);
      if ((inserted.rows ?? inserted).length > 0) return { saved: result.next };
    }
  }
  return { reject: { status: 503, body: { message: "Save is busy, please retry" } } };
}

// Old rows may hold text that isn't a number; rank those last instead of failing.
const earnedAsNumber = sql`(CASE WHEN ${leaderboardEntries.totalEarned} ~ '^[0-9]+([.][0-9]+)?([eE][+-]?[0-9]+)?$'
  THEN CAST(${leaderboardEntries.totalEarned} AS NUMERIC) ELSE 0 END)`;

async function updateLeaderboard(user: { id: number; username: string }, game: any) {
  const [prev] = await db.select().from(leaderboardEntries)
    .where(eq(leaderboardEntries.userId, user.id)).limit(1);
  const values = { userId: user.id, username: user.username, ...leaderboardStats(game, prev), updatedAt: new Date() };
  await db.insert(leaderboardEntries).values(values)
    .onConflictDoUpdate({ target: leaderboardEntries.userId, set: values });
}

export async function registerRoutes(app: Express): Promise<Server> {
  app.get("/auth/google", authLimiter, passport.authenticate("google", { scope: ["profile", "email"] }));

  app.get(
    "/auth/google/callback",
    passport.authenticate("google", { failureRedirect: "/?signin=failed" }),
    (req: Request, res: Response) => {
      console.log("🔑 OAuth callback - User authenticated:", req.user ? req.user.username : "NO USER");
      
      if (!req.user) {
        console.error("✗ No user in session after OAuth callback!");
        return res.status(500).send("Authentication failed: No user in session");
      }
      
      // Explicitly save session before redirecting to ensure it's persisted to PostgreSQL
      req.session.save((err: unknown) => {
        if (err) {
          console.error("✗ Session save error:", err);
          return res.status(500).send("Authentication failed: Could not save session");
        }
        
        // Verify user is authenticated after session save
        if (!req.isAuthenticated()) {
          console.error("✗ User not authenticated after session save!");
          return res.status(500).send("Authentication failed: Session not persisted");
        }
        
        console.log("✓ Session saved successfully, redirecting to game");
        res.redirect("/");
      });
    },
    // Google or the database failed: go back to the game instead of showing raw JSON.
    (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      console.error("Google sign-in failed:", err);
      res.redirect("/?signin=failed");
    }
  );

  app.post("/auth/username", authLimiter, async (req, res) => {
    try {
      const { username, password } = req.body;

      if (!username || typeof username !== "string" || username.trim().length === 0) {
        return res.status(400).json({ message: "Username is required" });
      }

      if (!password || typeof password !== "string" || password.length === 0) {
        return res.status(400).json({ message: "Password is required" });
      }

      const trimmedUsername = username.trim();
      const sanitizedUsername = trimmedUsername.replace(/[<>&"'`]/g, '');
      if (sanitizedUsername.length < 2) {
        return res.status(400).json({ message: "Username contains invalid characters" });
      }
      if (sanitizedUsername.length > 50) {
        return res.status(400).json({ message: "Username must be between 2 and 50 characters" });
      }

      if (password.length < 8) {
        return res.status(400).json({ message: "Password must be at least 8 characters" });
      }
      if (password.length > 128) {
        return res.status(400).json({ message: "Password too long" });
      }

      const existingUsers = await db
        .select()
        .from(users)
        .where(sql`lower(${users.username}) = lower(${sanitizedUsername})`)
        // An exact match wins if two older accounts differ only by case.
        .orderBy(desc(sql`${users.username} = ${sanitizedUsername}`))
        .limit(1);

      let user: User;
      if (existingUsers.length > 0) {
        user = existingUsers[0];
        
        if (!user.password) {
          return res.status(400).json({ message: "This account was created without a password. Please contact support." });
        }
        
        const passwordMatch = await bcrypt.compare(password, user.password);
        if (!passwordMatch) {
          console.log("✗ Invalid password for user:", user.username);
          return res.status(401).json({ message: "Invalid username or password" });
        }
        
        console.log("✓ Existing user authenticated:", user.username);
      } else {
        const hashedPassword = await bcrypt.hash(password, 10);
        const newUsers = await db
          .insert(users)
          .values({
            username: sanitizedUsername,
            password: hashedPassword,
            email: null,
            googleId: null,
            replitUserId: null,
          })
          .returning();
        user = newUsers[0];
        console.log("✓ New user created:", user.username);
      }

      req.login(user, (err) => {
        if (err) {
          console.error("✗ Username login error:", err);
          return res.status(500).json({ message: "Failed to log in" });
        }
        
        req.session.save((saveErr) => {
          if (saveErr) {
            console.error("✗ Session save error:", saveErr);
            return res.status(500).json({ message: "Failed to save session" });
          }
          
          console.log("✓ User logged in successfully:", user.username);
          res.json({ 
            success: true, 
            user: { 
              id: user.id, 
              username: user.username, 
              replitUserId: user.replitUserId, 
              googleId: user.googleId 
            } 
          });
        });
      });
    } catch (error) {
      console.error("✗ Username auth error:", error);
      res.status(500).json({ message: "Failed to authenticate" });
    }
  });


  app.get("/api/auth/user", async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      res.json({
        id: req.user.id,
        username: req.user.username,
        googleId: req.user.googleId,
        replitUserId: req.user.replitUserId,
      });
    } catch (error) {
      console.error("Get user error:", error);
      res.status(500).json({ message: "Failed to get user info" });
    }
  });

  app.post("/api/auth/logout", async (req, res) => {
    try {
      req.logout((err) => {
        if (err) {
          console.error("Logout error:", err);
          return res.status(500).json({ message: "Failed to logout" });
        }
        res.json({ success: true });
      });
    } catch (error) {
      console.error("Logout error:", error);
      res.status(500).json({ message: "Failed to logout" });
    }
  });

  // Health check — returns only liveness, never DB internals or error text.
  app.get("/api/db/test", async (_req, res) => {
    try {
      await db.execute(sql`SELECT 1`);
      res.json({ ok: true });
    } catch (error) {
      console.error("Database test error:", error);
      res.status(500).json({ ok: false });
    }
  });

  // Saves the game, and the profile (managers, achievements...) with it when
  // sent. baseRevision is the revision the client last loaded or saved: if the
  // row has moved on, another device or tab saved in between.
  app.post("/api/save", requireAuth, saveLimiter, async (req, res) => {
    try {
      const { gameState, profileState, baseRevision } = req.body ?? {};
      if (!isValidGameState(gameState)) {
        return res.status(400).json({ message: "Invalid game state payload" });
      }
      if (profileState != null && !isValidStatePayload(profileState)) {
        return res.status(400).json({ message: "Invalid profile state payload" });
      }

      const result = await changeSave(req.user!.id, (row) => {
        const existing = row ? splitRow(row).game : null;
        if (existing && isRegression(existing, gameState)) {
          return { reject: { status: 409, body: { message: "Save rejected: it would erase existing progress", code: "SAVE_REGRESSION" } } };
        }
        // Absent for tabs opened before this field existed.
        if (row && baseRevision !== undefined && Number(baseRevision) !== revisionOf(row)) {
          return { reject: { status: 409, body: { message: "Save rejected: newer progress exists", code: "SAVE_CONFLICT" } } };
        }
        return { next: mergeSave(row, { game: gameState, profile: profileState ?? undefined }) };
      });
      if ("reject" in result) return res.status(result.reject!.status).json(result.reject!.body);

      try {
        await updateLeaderboard(req.user!, gameState);
      } catch (lbErr) {
        console.error("Leaderboard update error (non-fatal):", lbErr);
      }

      res.set("Cache-Control", "no-store");
      res.json({ success: true, revision: revisionOf(result.saved) });
    } catch (error) {
      console.error("Save error:", error);
      res.status(500).json({ message: "Failed to save progress" });
    }
  });

  // Leaderboard routes
  const VALID_CATEGORIES = ["totalEarned", "totalTripsCompleted", "totalCustomersServed", "prestigeLevel", "timeMachineCount", "unlockedDestinationsCount"] as const;
  type LeaderboardCategory = typeof VALID_CATEGORIES[number];

  const categoryColumn: Record<LeaderboardCategory, any> = {
    totalEarned: leaderboardEntries.totalEarned,
    totalTripsCompleted: leaderboardEntries.totalTripsCompleted,
    totalCustomersServed: leaderboardEntries.totalCustomersServed,
    prestigeLevel: leaderboardEntries.prestigeLevel,
    timeMachineCount: leaderboardEntries.timeMachineCount,
    unlockedDestinationsCount: leaderboardEntries.unlockedDestinationsCount,
  };

  app.get("/api/leaderboard/:category", async (req, res) => {
    try {
      const category = req.params.category as LeaderboardCategory;
      if (!VALID_CATEGORIES.includes(category)) {
        return res.status(400).json({ message: "Invalid category" });
      }

      // totalEarned is stored as text -- cast to numeric for correct sort
      const orderExpr = category === "totalEarned"
        ? desc(earnedAsNumber)
        : desc(categoryColumn[category]);

      const rows = await db
        .select({
          userId: leaderboardEntries.userId,
          username: leaderboardEntries.username,
          totalEarned: leaderboardEntries.totalEarned,
          totalTripsCompleted: leaderboardEntries.totalTripsCompleted,
          totalCustomersServed: leaderboardEntries.totalCustomersServed,
          prestigeLevel: leaderboardEntries.prestigeLevel,
          timeMachineCount: leaderboardEntries.timeMachineCount,
          unlockedDestinationsCount: leaderboardEntries.unlockedDestinationsCount,
          updatedAt: leaderboardEntries.updatedAt,
        })
        .from(leaderboardEntries)
        .orderBy(orderExpr)
        .limit(50);

      // Add rank
      const ranked = rows.map((row, i) => ({ ...row, rank: i + 1 }));

      // If authenticated, find current user's rank if outside top 50
      let myEntry = null;
      if (req.user) {
        const myRank = ranked.find(r => r.userId === req.user!.id);
        if (!myRank) {
          const allRows = await db
            .select({ userId: leaderboardEntries.userId })
            .from(leaderboardEntries)
            .orderBy(orderExpr);
          const myIndex = allRows.findIndex(r => r.userId === req.user!.id);
          if (myIndex >= 0) {
            const myFull = await db
              .select()
              .from(leaderboardEntries)
              .where(eq(leaderboardEntries.userId, req.user.id))
              .limit(1);
            if (myFull.length > 0) {
              myEntry = { ...myFull[0], rank: myIndex + 1 };
            }
          }
        }
      }

      res.json({ entries: ranked, myEntry });
    } catch (error) {
      console.error("Leaderboard fetch error:", error);
      res.status(500).json({ message: "Failed to fetch leaderboard" });
    }
  });

  app.get("/api/leaderboard-ranks/me", requireAuth, async (req, res) => {
    try {
      const [me] = await db.select().from(leaderboardEntries)
        .where(eq(leaderboardEntries.userId, req.user!.id)).limit(1);
      const ranks: Record<string, number | null> = {};
      if (!me) {
        for (const category of VALID_CATEGORIES) ranks[category] = null;
        return res.json({ ranks });
      }
      const ahead = (category: LeaderboardCategory) => category === "totalEarned"
        ? sql<number>`count(*) FILTER (WHERE ${earnedAsNumber} > ${String(Number(me.totalEarned) || 0)}::numeric)`
        : sql<number>`count(*) FILTER (WHERE ${categoryColumn[category]} > ${me[category]})`;
      const [counts] = await db.select(
        Object.fromEntries(VALID_CATEGORIES.map((c) => [c, ahead(c)])) as Record<LeaderboardCategory, ReturnType<typeof ahead>>,
      ).from(leaderboardEntries);
      for (const category of VALID_CATEGORIES) ranks[category] = Number(counts[category]) + 1;
      res.json({ ranks });
    } catch (error) {
      console.error("My ranks error:", error);
      res.status(500).json({ message: "Failed to fetch your ranks" });
    }
  });

  app.get("/api/load", requireAuth, async (req, res) => {
    try {
      if (!req.user) {
        console.warn(`[LOAD] Unauthorized request`);
        return res.status(401).json({ message: "Unauthorized" });
      }

      console.log(`[LOAD] Request from user ${req.user.username} (${req.user.id})`);
      const save = await findSave(req.user.id);
      if (!save) {
        console.log(`[LOAD] No save found for user ${req.user.id}`);
        return res.status(404).json({ message: "No save found" });
      }

      // _backup/_profileBackup are server-side recovery data, _profile travels via /api/load-profile
      const { game: gameState, _profile, _rev: revision } = splitRow(save.gameState);
      if (typeof (gameState as any).totalEarned !== "number") {
        // Only a profile has been stored so far.
        return res.status(404).json({ message: "No save found", revision });
      }
      console.log(`[LOAD] Returning save for user ${req.user.id}, keys: ${gameState ? Object.keys(gameState).length : 0}`);

      res.set("Cache-Control", "no-store");
      res.json({ gameState, profileState: _profile ?? null, revision });
    } catch (error) {
      console.error("[LOAD] Error:", error);
      res.status(500).json({ message: "Failed to load progress" });
    }
  });

  // Swaps the live save with its _backup slot (the highest-progress state
  // ever seen for this user). Lets a player undo an accidental overwrite.
  app.post("/api/restore-backup", requireAuth, saveLimiter, async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      const result = await changeSave(req.user.id, (row) => {
        const { game, _profile, _profileBackup, _backup, _rev } = splitRow(row);
        if (!_backup || typeof _backup !== "object") {
          return { reject: { status: 404, body: { message: "No backup available for this save" } } };
        }
        // Swap: backups become live, the replaced state/profile become the new backups.
        return { next: {
          ...splitRow(_backup).game,
          _rev: _rev + 1,
          _profile: _profileBackup || _profile,
          _profileBackup: _profileBackup ? _profile : undefined,
          _backup: game,
        } };
      });
      if ("reject" in result) return res.status(result.reject!.status).json(result.reject!.body);
      console.log(`[RESTORE] User ${req.user.id} restored backup save`);
      res.set("Cache-Control", "no-store");
      res.json({ gameState: splitRow(result.saved).game, revision: revisionOf(result.saved) });
    } catch (error) {
      console.error("[RESTORE] Error:", error);
      res.status(500).json({ message: "Failed to restore backup" });
    }
  });

  // Disaster recovery: rebuilds a wiped save from the player's own leaderboard
  // highs (which are max-kept and survive wipes). Only fires when the live
  // save has lost >99.9% of the earnings the leaderboard proves they had, so
  // it can't be used to inflate progress. Visiting the URL only shows a button;
  // the rebuild itself is a POST so a link or image elsewhere can't trigger it.
  const RESCUE_DESTINATIONS = [
    "dinosaur", "egypt", "rome", "medieval", "viking", "renaissance",
    "industrial", "wildwest", "roaring20s", "spaceage", "future", "cyberpunk",
  ];
  const rescue = async (req: Request, res: Response) => {
    try {
      if (!req.user) return res.status(401).json({ message: "Unauthorized" });
      res.set("Cache-Control", "no-store");

      const html = (title: string, body: string) =>
        `<!DOCTYPE html><html><body style="font-family:sans-serif;max-width:520px;margin:48px auto;padding:24px;background:#111827;color:#e5e7eb;border-radius:12px;">
          <h2 style="color:#22d3ee;">${title}</h2><p>${body}</p>
          <a href="/" style="color:#22d3ee;">→ Back to the game</a></body></html>`;

      const [entry] = await db
        .select()
        .from(leaderboardEntries)
        .where(eq(leaderboardEntries.userId, req.user.id))
        .limit(1);
      if (!entry) {
        return res.status(404).send(html("No record found", "There is no leaderboard history for this account to rebuild from."));
      }

      const lbEarned = parseFloat(String(entry.totalEarned || 0));
      const current = ((await findSave(req.user.id))?.gameState as any) || {};
      const currentEarned = Number(current.totalEarned) || 0;

      // Low earnings are normal after a prestige, so that is not a wipe.
      if ((Number(current.prestigeLevel) || 0) > 0) {
        return res.status(409).send(html("Nothing to rescue", "Your save has prestige progress, so it hasn't been wiped."));
      }
      if (!(lbEarned > 1_000_000 && currentEarned < lbEarned / 1000)) {
        return res.status(409).send(html(
          "Nothing to rescue",
          `Your live save (${currentEarned.toExponential(2)} earned) is not far below your leaderboard record (${lbEarned.toExponential(2)}), so no rebuild is needed.`
        ));
      }

      if (req.method !== "POST") {
        return res.send(html(
          "Rebuild your save?",
          `Your leaderboard record shows <b>${lbEarned.toLocaleString()}</b> lifetime earnings, far more than your current save. Rebuilding replaces the current save; it is kept as a backup.
          <form method="post" action="/api/rescue"><button style="padding:10px 18px;background:#0891b2;color:#fff;border:0;border-radius:8px;">Rebuild my save</button></form>`
        ));
      }

      const unlockedCount = Math.max(1, Math.min(RESCUE_DESTINATIONS.length, Number(entry.unlockedDestinationsCount) || 1));
      const unlocked = RESCUE_DESTINATIONS.slice(0, unlockedCount);
      const rebuilt = {
        chronocoins: Math.floor(lbEarned * 0.5),
        totalEarned: lbEarned,
        totalTripsCompleted: Number(entry.totalTripsCompleted) || 0,
        totalCustomersServed: Number(entry.totalCustomersServed) || 0,
        totalManagerUpgrades: 0,
        timeMachineLevel: 1,
        timeMachineCapacity: 1,
        timeMachineSpeed: 1,
        timeMachineCount: Math.max(1, Number(entry.timeMachineCount) || 1),
        customerGenerationRate: 1,
        queueSize: 1,
        boardingSpeed: 1,
        vipChance: 1,
        turnaroundTime: 1,
        artifactScanner: 1,
        offlineInfra: 1,
        autoDispatch: 1,
        eraExpertise: 1,
        waitingCustomers: 0,
        processingCustomers: 0,
        nextCustomerId: (Number(entry.totalCustomersServed) || 0) + 1,
        unlockedDestinations: unlocked,
        currentDestination: unlocked[unlocked.length - 1],
        prestigeLevel: Number(entry.prestigeLevel) || 0,
        prestigePoints: 0,
        tutorialShown: true,
        lastPlayTime: Date.now(),
        coinsPerSecond: 0,
      };

      const result = await changeSave(req.user.id, (row) =>
        revisionOf(row) === revisionOf(current)
          ? { next: mergeSave(row, { game: rebuilt }) }
          : { reject: { status: 409, body: null } });
      if ("reject" in result) {
        return res.status(409).send(html("Please try again", "Your save changed while it was being rebuilt. Close the game in other tabs and retry."));
      }
      console.log(`[RESCUE] Rebuilt save for user ${req.user.id} from leaderboard: earned ${lbEarned}, coins ${rebuilt.chronocoins}`);
      res.set("Cache-Control", "no-store");
      res.send(html(
        "Save rebuilt ✓",
        `Restored from your leaderboard record: <b>${lbEarned.toLocaleString()} lifetime earnings</b>, ${Number(entry.totalTripsCompleted).toLocaleString()} trips, ${Number(entry.totalCustomersServed).toLocaleString()} customers, ${entry.timeMachineCount} machines, ${unlockedCount} eras — plus <b>${rebuilt.chronocoins.toLocaleString()} chronocoins</b> to re-buy your upgrades. Reload the game on a signed-in device to pick it up.`
      ));
    } catch (error) {
      console.error("[RESCUE] Error:", error);
      res.status(500).json({ message: "Failed to rebuild save" });
    }
  };
  app.get("/api/rescue", requireAuth, rescue);
  app.post("/api/rescue", requireAuth, saveLimiter, rescue);

  // Profile save/load - separate endpoint for managers, achievements, artifacts, missions, perks
  // Stored as profileState inside the same gameSaves row
  app.post("/api/save-profile", requireAuth, saveLimiter, async (req, res) => {
    try {
      if (!req.user) return res.status(401).json({ message: "Unauthorized" });
      const { profileState } = req.body;

      if (!isValidStatePayload(profileState)) {
        return res.status(400).json({ message: "Invalid profile state payload" });
      }

      const result = await changeSave(req.user.id, (row) => ({ next: mergeSave(row, { profile: profileState }) }));
      if ("reject" in result) return res.status(result.reject!.status).json(result.reject!.body);
      res.json({ ok: true });
    } catch (error) {
      console.error("Profile save error:", error);
      res.status(500).json({ message: "Failed to save profile" });
    }
  });

  app.get("/api/load-profile", requireAuth, async (req, res) => {
    try {
      if (!req.user) {
        console.warn(`[LOAD-PROFILE] Unauthorized request`);
        return res.status(401).json({ message: "Unauthorized" });
      }

      console.log(`[LOAD-PROFILE] Request from user ${req.user.username} (${req.user.id})`);
      const save = await findSave(req.user.id);
      if (!save) {
        console.log(`[LOAD-PROFILE] No save found for user ${req.user.id}`);
        return res.json({ profileState: null });
      }

      const gs = save.gameState as any;
      const profileState = gs?._profile || null;
      console.log(`[LOAD-PROFILE] Returning profile for user ${req.user.id}:`, {
        hasProfile: !!profileState,
        keys: profileState ? Object.keys(profileState) : [],
      });

      res.set("Cache-Control", "no-store");
      res.json({ profileState });
    } catch (error) {
      console.error("[LOAD-PROFILE] Error:", error);
      res.status(500).json({ message: "Failed to load profile" });
    }
  });

  // Sitemap for SEO/AdSense content crawling
  app.get("/sitemap.xml", (_req, res) => {
    res.set("Content-Type", "application/xml");
    res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://timetraveltycoon.onrender.com/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>https://timetraveltycoon.onrender.com/about</loc>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
</urlset>`);
  });

  // Robots.txt
  app.get("/robots.txt", (_req, res) => {
    res.set("Content-Type", "text/plain");
    res.send(`User-agent: *\nAllow: /\nSitemap: https://timetraveltycoon.onrender.com/sitemap.xml`);
  });

  const httpServer = createServer(app);

  return httpServer;
}
