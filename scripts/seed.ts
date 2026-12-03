// Creates a demo account with sample data. Safe to run again (it resets the demo users).
// Usage: npm run db:seed
import bcrypt from "bcryptjs";
import { inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { categories, taskAssignees, tasks, users } from "../src/db/schema";

const url = process.env.DATABASE_URL!;
const pool = new Pool({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false } });
const db = drizzle(pool);

const H = 3600_000, D = 24 * H;
const at = (ms: number) => new Date(Date.now() + ms);

async function main() {
  const emails = ["demo@taskflow.app", "ammy@taskflow.app", "nat@taskflow.app", "ploy@taskflow.app"];
  await db.delete(users).where(inArray(users.email, emails)); // cascades to their tasks and categories

  const passwordHash = await bcrypt.hash("demo1234", 10);
  const [demo, ammy, nat, ploy] = await db
    .insert(users)
    .values([
      { name: "Demo User", email: emails[0], passwordHash },
      { name: "Ammy K.", email: emails[1], passwordHash },
      { name: "Nattapong S.", email: emails[2], passwordHash },
      { name: "Ploy W.", email: emails[3], passwordHash },
    ])
    .returning();

  const [work, study, personal, health, recruiting] = await db
    .insert(categories)
    .values([
      { userId: demo.id, name: "Work", color: "#6366f1" },
      { userId: demo.id, name: "Study", color: "#0ea5e9" },
      { userId: demo.id, name: "Personal", color: "#10b981" },
      { userId: demo.id, name: "Health", color: "#ef4444" },
      { userId: ammy.id, name: "Recruiting", color: "#f59e0b" },
    ])
    .returning();

  type NewTask = typeof tasks.$inferInsert & { tag?: (typeof demo)[] };
  const data: NewTask[] = [
    { ownerId: demo.id, categoryId: work.id, title: "Prepare sprint planning slides", description: "Summarise last sprint and list goals for the next one", priority: "HIGH", status: "IN_PROGRESS", dueDate: at(5 * H), tag: [nat] },
    { ownerId: demo.id, categoryId: work.id, title: "Fix login redirect bug", description: "Users are sent to / instead of the page they wanted", priority: "HIGH", status: "PENDING", dueDate: at(-1 * D), tag: [nat, ploy] },
    { ownerId: demo.id, categoryId: work.id, title: "Code review: payment API", priority: "MEDIUM", status: "PENDING", dueDate: at(2 * D), tag: [ploy] },
    { ownerId: demo.id, categoryId: work.id, title: "Write API documentation", priority: "LOW", status: "COMPLETED", dueDate: at(-2 * D), completedAt: at(-2 * D) },
    { ownerId: demo.id, categoryId: work.id, title: "Deploy v1.2 to production", priority: "HIGH", status: "COMPLETED", dueDate: at(-3 * D), completedAt: at(-3 * D), tag: [nat] },
    { ownerId: demo.id, categoryId: study.id, title: "Read chapter 5: Database indexing", priority: "MEDIUM", status: "PENDING", dueDate: at(3 * D) },
    { ownerId: demo.id, categoryId: study.id, title: "Finish React course module", priority: "MEDIUM", status: "IN_PROGRESS", dueDate: at(4 * D) },
    { ownerId: demo.id, categoryId: study.id, title: "Submit cloud computing lab", priority: "HIGH", status: "COMPLETED", dueDate: at(-1 * D), completedAt: at(-1 * D - 3 * H) },
    { ownerId: demo.id, categoryId: personal.id, title: "Pay electricity bill", priority: "MEDIUM", status: "PENDING", dueDate: at(-4 * H) },
    { ownerId: demo.id, categoryId: personal.id, title: "Buy groceries", description: "Milk, eggs, rice, vegetables", priority: "LOW", status: "COMPLETED", completedAt: at(-5 * H) },
    { ownerId: demo.id, categoryId: personal.id, title: "Plan weekend trip", priority: "LOW", status: "PENDING", dueDate: at(6 * D) },
    { ownerId: demo.id, categoryId: health.id, title: "Gym: leg day", priority: "LOW", status: "COMPLETED", completedAt: at(-4 * D) },
    { ownerId: demo.id, categoryId: health.id, title: "Book dentist appointment", priority: "MEDIUM", status: "PENDING" },
    { ownerId: demo.id, title: "Clean up downloads folder", priority: "LOW", status: "PENDING" },
    // Tasks created by another user that tag the demo user
    { ownerId: ammy.id, categoryId: recruiting.id, title: "Interview feedback for trainee candidates", description: "Share your notes before Friday", priority: "HIGH", status: "PENDING", dueDate: at(1 * D), tag: [demo] },
    { ownerId: ammy.id, categoryId: recruiting.id, title: "Update onboarding checklist", priority: "MEDIUM", status: "IN_PROGRESS", dueDate: at(5 * D), tag: [demo, ploy] },
  ];

  for (const { tag = [], ...t } of data) {
    const [row] = await db.insert(tasks).values(t).returning({ id: tasks.id });
    if (tag.length) await db.insert(taskAssignees).values(tag.map((u) => ({ taskId: row.id, userId: u.id })));
  }

  console.log("✔ Seeded demo data. Log in with demo@taskflow.app / demo1234");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => pool.end());
