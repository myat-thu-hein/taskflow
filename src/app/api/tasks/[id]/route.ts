import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { categories, taskAssignees, tasks, users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { taskUpdateSchema, firstError } from "@/lib/validation";
import { getTask, visibleTo } from "@/lib/taskQuery";

type Ctx = { params: Promise<{ id: string }> };

async function findVisible(id: string, userId: string) {
  const [row] = await db.select().from(tasks).where(and(eq(tasks.id, id), visibleTo(userId)));
  return row ?? null;
}

export async function GET(_req: Request, { params }: Ctx) {
  const { session, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  if (!(await findVisible(id, session.userId))) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  return NextResponse.json({ task: await getTask(id) });
}

/**
 * Owner: can change everything.
 * Tagged user: can only change the status.
 */
export async function PATCH(req: Request, { params }: Ctx) {
  const { session, error } = await requireUser();
  if (error) return error;
  const { id } = await params;

  const existing = await findVisible(id, session.userId);
  if (!existing) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  const parsed = taskUpdateSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 400 });
  const { assigneeIds, categoryId, dueDate, ...data } = parsed.data;

  if (existing.ownerId !== session.userId && Object.keys(parsed.data).some((k) => k !== "status")) {
    return NextResponse.json({ error: "Only the task owner can edit this task. You can change its status." }, { status: 403 });
  }

  if (categoryId) {
    const [cat] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.id, categoryId), eq(categories.userId, existing.ownerId)));
    if (!cat) return NextResponse.json({ error: "Category not found" }, { status: 400 });
  }

  const update: Partial<typeof tasks.$inferInsert> = { ...data, updatedAt: new Date() };
  if (data.description !== undefined) update.description = data.description || null;
  if (dueDate !== undefined) update.dueDate = dueDate ? new Date(dueDate) : null;
  if (categoryId !== undefined) update.categoryId = categoryId || null;
  // Keep completedAt in sync with status (used by the dashboard)
  if (data.status && data.status !== existing.status) {
    update.completedAt = data.status === "COMPLETED" ? new Date() : null;
  }

  await db.transaction(async (tx) => {
    if (assigneeIds) {
      const ids = assigneeIds.filter((u) => u !== existing.ownerId);
      const valid = ids.length ? await tx.select({ id: users.id }).from(users).where(inArray(users.id, ids)) : [];
      await tx.delete(taskAssignees).where(eq(taskAssignees.taskId, id));
      if (valid.length) await tx.insert(taskAssignees).values(valid.map((u) => ({ taskId: id, userId: u.id })));
    }
    await tx.update(tasks).set(update).where(eq(tasks.id, id));
  });

  return NextResponse.json({ task: await getTask(id) });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { session, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  const existing = await findVisible(id, session.userId);
  if (!existing) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  if (existing.ownerId !== session.userId) {
    return NextResponse.json({ error: "Only the task owner can delete this task" }, { status: 403 });
  }
  await db.delete(tasks).where(eq(tasks.id, id));
  return NextResponse.json({ ok: true });
}
