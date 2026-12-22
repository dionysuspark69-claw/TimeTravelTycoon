import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { rawQuery } from "./db";

// Sessions use the same HTTP connection as the rest of the app. A WebSocket pool
// was used here before, and when it couldn't connect, everyone holding a session
// cookie got a 500 on every request while the rest of the site looked healthy.
export function createSessionStore(): session.Store {
  let tableReady: Promise<unknown> | undefined;

  const query = async (text: string, params: unknown[] = []) => {
    // Forget a failure, so one bad request can't break this instance for good.
    tableReady ??= rawQuery(
      `CREATE TABLE IF NOT EXISTS "session" (
        "sid" varchar NOT NULL COLLATE "default" PRIMARY KEY,
        "sess" json NOT NULL,
        "expire" timestamp(6) NOT NULL
      )`,
      [],
    ).catch((error) => {
      tableReady = undefined;
      throw error;
    });
    await tableReady;
    return rawQuery(text, params.map((p) => (p !== null && typeof p === "object" ? JSON.stringify(p) : p)));
  };

  const PgSession = connectPgSimple(session);
  return new PgSession({ pool: { query } as any, tableName: "session" });
}
