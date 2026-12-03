import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, users } from "@/db/schema";
import { registerSchema, firstError } from "@/lib/validation";
import { COOKIE_NAME, cookieOptions, signSession } from "@/lib/jwt";

const DEFAULT_CATEGORIES = [
  { name: "Work", color: "#6366f1" },
  { name: "Study", color: "#0ea5e9" },
  { name: "Personal", color: "#10b981" },
];

export async function POST(req: Request) {
  const parsed = registerSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 400 });
  const { name, email, password } = parsed.data;

  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (exists) return NextResponse.json({ error: "Email is already registered" }, { status: 409 });

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await db.transaction(async (tx) => {
    const [u] = await tx.insert(users).values({ name, email, passwordHash }).returning();
    // Give every new user a few starter categories
    await tx.insert(categories).values(DEFAULT_CATEGORIES.map((c) => ({ ...c, userId: u.id })));
    return u;
  });

  const token = await signSession({ userId: user.id, name: user.name, email: user.email });
  const res = NextResponse.json({ user: { id: user.id, name: user.name, email: user.email } }, { status: 201 });
  res.cookies.set(COOKIE_NAME, token, cookieOptions);
  return res;
}
