import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { loginSchema, firstError } from "@/lib/validation";
import { COOKIE_NAME, cookieOptions, signSession } from "@/lib/jwt";

export async function POST(req: Request) {
  const parsed = loginSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 400 });
  const { email, password } = parsed.data;

  const [user] = await db.select().from(users).where(eq(users.email, email));
  // Same message for both cases so we don't reveal which emails exist
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return NextResponse.json({ error: "Incorrect email or password" }, { status: 401 });
  }

  const token = await signSession({ userId: user.id, name: user.name, email: user.email });
  const res = NextResponse.json({ user: { id: user.id, name: user.name, email: user.email } });
  res.cookies.set(COOKIE_NAME, token, cookieOptions);
  return res;
}
