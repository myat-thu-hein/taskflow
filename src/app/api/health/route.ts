import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export const dynamic = "force-dynamic";

/**
 * GET /api/health — setup check. Shows what is configured, never the secrets themselves.
 */
export async function GET() {
  const url = process.env.DATABASE_URL;
  let host = "not set";
  try {
    if (url) host = new URL(url).hostname;
  } catch {
    host = "invalid URL";
  }

  const checks: Record<string, string> = {
    JWT_SECRET: process.env.JWT_SECRET ? "OK (set)" : "MISSING – add JWT_SECRET in Vercel → Settings → Environment Variables, then redeploy",
    DATABASE_URL: url ? `OK (host: ${host})` : "MISSING – connect your Neon database to this project, then redeploy",
  };

  if (url) {
    try {
      const rows = await db.execute(
        sql`select table_name from information_schema.tables where table_schema = 'public' and table_name in ('users','categories','tasks','task_assignees')`,
      );
      const found = rows.rows.map((r) => String(r.table_name));
      checks.database_connection = "OK";
      checks.tables =
        found.length === 4 ? "OK (all 4 tables exist)" : `MISSING – found [${found.join(", ")}]. Run "npm run db:push" with this DATABASE_URL`;
      if (found.includes("users")) {
        const demo = await db.execute(sql`select count(*)::int as n from users where email = 'demo@taskflow.app'`);
        checks.demo_account = Number(demo.rows[0]?.n) > 0 ? "OK" : 'MISSING – run "npm run db:seed" with this DATABASE_URL';
      }
    } catch (e) {
      const err = e as { cause?: { code?: string; message?: string }; code?: string; message?: string };
      const cause = err.cause ?? err;
      checks.database_connection = `FAILED – ${cause.code ?? ""} ${cause.message ?? "unknown error"}`.trim();
    }
  }

  const ok = Object.values(checks).every((v) => v.startsWith("OK"));
  return NextResponse.json({ status: ok ? "ALL GOOD" : "PROBLEM FOUND", checks }, { status: ok ? 200 : 500 });
}
