import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { eq, sql } from "drizzle-orm";
import { db } from "./db";
import { users, type User } from "@shared/schema";

const callbackURL = process.env.GOOGLE_CALLBACK_URL
  || (process.env.NODE_ENV === "production"
    ? "https://timetraveltycoon.onrender.com/auth/google/callback"
    : "http://localhost:5000/auth/google/callback");

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL,
        state: true, // ties the callback to the browser that started the sign-in
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const googleId = profile.id;
          const email = profile.emails?.[0]?.value || null;
          const username = (profile.displayName || "User").replace(/[<>&"'`]/g, '').slice(0, 50) || "User";

          const existingUsers = await db
            .select()
            .from(users)
            .where(eq(users.googleId, googleId))
            .limit(1);

          if (existingUsers.length > 0) {
            return done(null, existingUsers[0]);
          }

          // Usernames are unique but display names aren't, so add a number when
          // the name is taken rather than failing the sign-in.
          for (let attempt = 0; attempt < 8; attempt++) {
            const candidate = attempt === 0 ? username : `${username.slice(0, 44)} ${Math.floor(1000 + Math.random() * 9000)}`;
            const [taken] = await db.select({ id: users.id }).from(users)
              .where(sql`lower(${users.username}) = lower(${candidate})`).limit(1);
            if (taken) continue;
            const [created] = await db.insert(users)
              .values({ googleId, email, username: candidate })
              .onConflictDoNothing()
              .returning();
            if (created) return done(null, created);
            // Lost a race: either this same Google account or the name got in first.
            const [again] = await db.select().from(users).where(eq(users.googleId, googleId)).limit(1);
            if (again) return done(null, again);
          }
          return done(new Error("Could not create an account"));
        } catch (error) {
          console.error("Google OAuth error:", error);
          return done(error as Error);
        }
      }
    )
  );
} else {
  console.warn("⚠️  Google OAuth credentials not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to enable Google sign-in.");
}

passport.serializeUser((user, done) => {
  const userId = (user as User).id;
  console.log("🔐 Serializing user:", userId);
  done(null, userId);
});

passport.deserializeUser(async (id: number, done) => {
  console.log("🔓 Deserializing user:", id);
  try {
    const result = await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    if (result.length > 0) {
      console.log("✓ User found:", result[0].username);
      done(null, result[0]);
    } else {
      console.error("✗ User not found in database:", id);
      done(null, false); // treat as signed out; an error here would break every request
    }
  } catch (error) {
    console.error("✗ Deserialize error:", error);
    done(error);
  }
});

export default passport;
