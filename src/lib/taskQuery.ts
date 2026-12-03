import { and, eq, exists, inArray, or, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { categories, taskAssignees, tasks, users } from "@/db/schema";

/** SQL condition: the user is tagged on the task. */
export function assignedTo(userId: string): SQL {
  return exists(
    db.select({ one: taskAssignees.taskId }).from(taskAssignees).where(and(eq(taskAssignees.taskId, tasks.id), eq(taskAssignees.userId, userId))),
  );
}

/** A user can see tasks they own or are tagged on. */
export function visibleTo(userId: string): SQL {
  return or(eq(tasks.ownerId, userId), assignedTo(userId))!;
}

type TaskRow = typeof tasks.$inferSelect;
const userCols = { id: users.id, name: users.name, email: users.email };

/** Attach owner, category and tagged users to task rows (3 batched queries, no N+1). */
export async function hydrate(rows: TaskRow[]) {
  if (rows.length === 0) return [];
  const ownerIds = [...new Set(rows.map((r) => r.ownerId))];
  const categoryIds = [...new Set(rows.map((r) => r.categoryId).filter((x): x is string => !!x))];
  const taskIds = rows.map((r) => r.id);

  const [owners, cats, assigned] = await Promise.all([
    db.select(userCols).from(users).where(inArray(users.id, ownerIds)),
    categoryIds.length ? db.select().from(categories).where(inArray(categories.id, categoryIds)) : Promise.resolve([]),
    db
      .select({ taskId: taskAssignees.taskId, ...userCols })
      .from(taskAssignees)
      .innerJoin(users, eq(users.id, taskAssignees.userId))
      .where(inArray(taskAssignees.taskId, taskIds)),
  ]);

  const ownerMap = new Map(owners.map((o) => [o.id, o]));
  const catMap = new Map(cats.map((c) => [c.id, { id: c.id, name: c.name, color: c.color }]));

  return rows.map((r) => ({
    ...r,
    owner: ownerMap.get(r.ownerId)!,
    category: r.categoryId ? catMap.get(r.categoryId) ?? null : null,
    assignees: assigned.filter((a) => a.taskId === r.id).map(({ taskId: _t, ...user }) => ({ user })),
  }));
}

export async function getTask(id: string) {
  const [row] = await db.select().from(tasks).where(eq(tasks.id, id));
  return row ? (await hydrate([row]))[0] : null;
}
