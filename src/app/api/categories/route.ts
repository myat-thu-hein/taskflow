import { NextResponse } from "next/server";
import { and, asc, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, tasks } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { categorySchema, firstError } from "@/lib/validation";

export async function GET() {
  const { session, error } = await requireUser();
  if (error) return error;
  const rows = await db
    .select({ id: categories.id, name: categories.name, color: categories.color, taskCount: count(tasks.id) })
    .from(categories)
    .leftJoin(tasks, eq(tasks.categoryId, categories.id))
    .where(eq(categories.userId, session.userId))
    .groupBy(categories.id)
    .orderBy(asc(categories.name));
  return NextResponse.json({
    categories: rows.map(({ taskCount, ...c }) => ({ ...c, _count: { tasks: taskCount } })),
  });
}

export async function POST(req: Request) {
  const { session, error } = await requireUser();
  if (error) return error;
  const parsed = categorySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 400 });

  const [dup] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.userId, session.userId), eq(categories.name, parsed.data.name)));
  if (dup) return NextResponse.json({ error: "You already have a category with that name" }, { status: 409 });

  const [category] = await db.insert(categories).values({ ...parsed.data, userId: session.userId }).returning();
  return NextResponse.json({ category }, { status: 201 });
}
