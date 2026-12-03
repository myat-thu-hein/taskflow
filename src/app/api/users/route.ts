import { NextResponse } from "next/server";
import { and, asc, ilike, ne, or } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/auth";

/** Search other users so they can be tagged on a task. */
export async function GET(req: Request) {
  const { session, error } = await requireUser();
  if (error) return error;
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;

  const result = await db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(and(ne(users.id, session.userId), q ? or(ilike(users.name, like), ilike(users.email, like)) : undefined))
    .orderBy(asc(users.name))
    .limit(20);
  return NextResponse.json({ users: result });
}
