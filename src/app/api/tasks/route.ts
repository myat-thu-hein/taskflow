import { NextResponse } from "next/server";
import { and, asc, desc, eq, gte, ilike, inArray, isNull, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { categories, taskAssignees, tasks, users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { taskSchema, statusEnum, priorityEnum, firstError } from "@/lib/validation";
import { assignedTo, getTask, hydrate, visibleTo } from "@/lib/taskQuery";
import { dayRange, parseTz } from "@/lib/dates";

/**
 * GET /api/tasks
 * Query params (all optional):
 *  q          – search in title/description
 *  status     – PENDING | IN_PROGRESS | COMPLETED
 *  priority   – LOW | MEDIUM | HIGH
 *  categoryId – category id, or "none"
 *  scope      – all (default) | mine (I created) | assigned (tagged on me)
 *  due        – overdue | today | week | none
 *  sort       – due (default) | created | priority | title
 *  tz         – browser timezone offset in minutes
 */
export async function GET(req: Request) {
  const { session, error } = await requireUser();
  if (error) return error;
  const uid = session.userId;
  const sp = new URL(req.url).searchParams;
  const where: SQL[] = [];

  const scope = sp.get("scope");
  if (scope === "mine") where.push(eq(tasks.ownerId, uid));
  else if (scope === "assigned") where.push(assignedTo(uid));
  else where.push(visibleTo(uid));

  const q = sp.get("q")?.trim();
  if (q) {
    const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
    where.push(or(ilike(tasks.title, like), ilike(tasks.description, like))!);
  }

  const status = statusEnum.safeParse(sp.get("status"));
  if (status.success) where.push(eq(tasks.status, status.data));

  const priority = priorityEnum.safeParse(sp.get("priority"));
  if (priority.success) where.push(eq(tasks.priority, priority.data));

  const categoryId = sp.get("categoryId");
  if (categoryId === "none") where.push(isNull(tasks.categoryId));
  else if (categoryId) where.push(eq(tasks.categoryId, categoryId));

  const now = new Date();
  const { start, end } = dayRange(parseTz(sp.get("tz")), now);
  switch (sp.get("due")) {
    case "overdue":
      where.push(lt(tasks.dueDate, now), ne(tasks.status, "COMPLETED"));
      break;
    case "today":
      where.push(gte(tasks.dueDate, start), lt(tasks.dueDate, end));
      break;
    case "week":
      where.push(gte(tasks.dueDate, start), lt(tasks.dueDate, new Date(start.getTime() + 7 * 86_400_000)));
      break;
    case "none":
      where.push(isNull(tasks.dueDate));
      break;
  }

  const dueAsc = sql`${tasks.dueDate} asc nulls last`;
  let orderBy: SQL[];
  switch (sp.get("sort")) {
    case "created":
      orderBy = [desc(tasks.createdAt)];
      break;
    case "priority":
      // enum order is LOW < MEDIUM < HIGH, so desc puts HIGH first
      orderBy = [desc(tasks.priority), dueAsc];
      break;
    case "title":
      orderBy = [asc(sql`lower(${tasks.title})`)];
      break;
    default:
      // open tasks first, then by nearest due date
      orderBy = [asc(sql`(${tasks.status} = 'COMPLETED')`), dueAsc, desc(tasks.createdAt)];
  }

  const rows = await db.select().from(tasks).where(and(...where)).orderBy(...orderBy).limit(500);
  return NextResponse.json({ tasks: await hydrate(rows) });
}

export async function POST(req: Request) {
  const { session, error } = await requireUser();
  if (error) return error;
  const parsed = taskSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 400 });
  const { assigneeIds = [], categoryId, dueDate, ...data } = parsed.data;

  if (categoryId) {
    const [cat] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.id, categoryId), eq(categories.userId, session.userId)));
    if (!cat) return NextResponse.json({ error: "Category not found" }, { status: 400 });
  }

  const ids = assigneeIds.filter((id) => id !== session.userId);
  const validAssignees = ids.length ? await db.select({ id: users.id }).from(users).where(inArray(users.id, ids)) : [];

  const id = await db.transaction(async (tx) => {
    const [task] = await tx
      .insert(tasks)
      .values({
        ...data,
        description: data.description || null,
        dueDate: dueDate ? new Date(dueDate) : null,
        completedAt: data.status === "COMPLETED" ? new Date() : null,
        ownerId: session.userId,
        categoryId: categoryId || null,
      })
      .returning({ id: tasks.id });
    if (validAssignees.length) {
      await tx.insert(taskAssignees).values(validAssignees.map((u) => ({ taskId: task.id, userId: u.id })));
    }
    return task.id;
  });

  return NextResponse.json({ task: await getTask(id) }, { status: 201 });
}
