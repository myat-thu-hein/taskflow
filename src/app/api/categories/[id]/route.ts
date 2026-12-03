import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { categorySchema, firstError } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

const mine = (id: string, userId: string) => and(eq(categories.id, id), eq(categories.userId, userId));

export async function PATCH(req: Request, { params }: Ctx) {
  const { session, error } = await requireUser();
  if (error) return error;
  const { id } = await params;

  const parsed = categorySchema.partial().safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 400 });

  try {
    const [category] = await db.update(categories).set(parsed.data).where(mine(id, session.userId)).returning();
    if (!category) return NextResponse.json({ error: "Category not found" }, { status: 404 });
    return NextResponse.json({ category });
  } catch {
    // unique (user_id, name) violated
    return NextResponse.json({ error: "You already have a category with that name" }, { status: 409 });
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { session, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  // Tasks in this category are kept; their category becomes empty (ON DELETE SET NULL)
  const deleted = await db.delete(categories).where(mine(id, session.userId)).returning({ id: categories.id });
  if (!deleted.length) return NextResponse.json({ error: "Category not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
