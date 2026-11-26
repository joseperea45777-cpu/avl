import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  requireAdminMutationAuth,
  revokeCurrentAdminSession,
} from "@/lib/adminAuth";

export async function POST(request: Request) {
  const auth = await requireAdminMutationAuth(request);
  if (!auth.ok && auth.status === 403) {
    return NextResponse.json({ error: auth.error }, { status: 403 });
  }

  await revokeCurrentAdminSession();

  const response = NextResponse.json({ ok: true }, { status: 200 });
  response.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
