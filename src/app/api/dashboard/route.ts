import { NextResponse } from "next/server";
import { and, asc, count, eq, gte, isNull, lt, ne, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { categories, tasks } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { assignedTo, hydrate, visibleTo } from "@/lib/taskQuery";
import { dayRange, parseTz } from "@/lib/dates";

export async function GET(req: Request) {
  const { session, error } = await requireUser();
  if (error) return error;
  const uid = session.userId;
  const tz = parseTz(new URL(req.url).searchParams.get("tz"));
  const now = new Date();
  const { start: todayStart, end: todayEnd } = dayRange(tz, now);
  const visible = visibleTo(uid);
  const open = ne(tasks.status, "COMPLETED");
  const countWhere = async (...conds: SQL[]) => (await db.select({ n: count() }).from(tasks).where(and(...conds)))[0].n;

  const [byStatus, byPriority, overdue, dueToday, assignedToMe, cats, uncategorized, upcomingRows, recentDone] = await Promise.all([
    db.select({ status: tasks.status, n: count() }).from(tasks).where(visible).groupBy(tasks.status),
    db.select({ priority: tasks.priority, n: count() }).from(tasks).where(and(visible, open)).groupBy(tasks.priority),
    countWhere(visible, open, lt(tasks.dueDate, now)),
    countWhere(visible, open, gte(tasks.dueDate, todayStart), lt(tasks.dueDate, todayEnd)),
    countWhere(assignedTo(uid), open),
    db
      .select({ name: categories.name, color: categories.color, count: count(tasks.id) })
      .from(categories)
      .leftJoin(tasks, eq(tasks.categoryId, categories.id))
      .where(eq(categories.userId, uid))
      .groupBy(categories.id)
      .orderBy(asc(categories.name)),
    countWhere(eq(tasks.ownerId, uid), isNull(tasks.categoryId)),
    db.select().from(tasks).where(and(visible, open, gte(tasks.dueDate, now))).orderBy(asc(tasks.dueDate)).limit(6),
    db
      .select({ completedAt: tasks.completedAt })
      .from(tasks)
      .where(and(visible, eq(tasks.status, "COMPLETED"), gte(tasks.completedAt, new Date(todayStart.getTime() - 6 * 86_400_000)))),
  ]);

  const status = { PENDING: 0, IN_PROGRESS: 0, COMPLETED: 0 };
  byStatus.forEach((s) => (status[s.status] = s.n));
  const total = status.PENDING + status.IN_PROGRESS + status.COMPLETED;

  const priority = { LOW: 0, MEDIUM: 0, HIGH: 0 };
  byPriority.forEach((p) => (priority[p.priority] = p.n));

  // Tasks completed on each of the last 7 days (in the user's time zone)
  const week = Array.from({ length: 7 }, (_, i) => {
    const dayStart = new Date(todayStart.getTime() - (6 - i) * 86_400_000);
    const dayEnd = new Date(dayStart.getTime() + 86_400_000);
    return {
      date: new Date(dayStart.getTime() - tz * 60_000).toISOString().slice(0, 10),
      completed: recentDone.filter((t) => t.completedAt && t.completedAt >= dayStart && t.completedAt < dayEnd).length,
    };
  });

  return NextResponse.json({
    total,
    status,
    priority,
    overdue,
    dueToday,
    assignedToMe,
    completionRate: total ? Math.round((status.COMPLETED / total) * 100) : 0,
    categories: [...cats, ...(uncategorized ? [{ name: "Uncategorized", color: "#94a3b8", count: uncategorized }] : [])],
    upcoming: await hydrate(upcomingRows),
    week,
  });
}
