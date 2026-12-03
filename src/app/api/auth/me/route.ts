import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";

export async function GET() {
  const { session, error } = await requireUser();
  if (error) return error;
  return NextResponse.json({ user: { id: session.userId, name: session.name, email: session.email } });
}
