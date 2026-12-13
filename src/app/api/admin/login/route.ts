import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  isAdminAuthenticated,
  signAdminToken,
  verifyPasscode,
  verifySupabaseAdminEmailPassword,
} from "@/lib/auth";

export async function GET() {
  const authenticated = await isAdminAuthenticated();
  return NextResponse.json({ authenticated });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      passcode?: string;
      email?: string;
      password?: string;
    };

    let valid = false;
    if (body.email && body.password) {
      valid = await verifySupabaseAdminEmailPassword(body.email, body.password);
    }
    if (!valid && typeof body.passcode === "string" && body.passcode.length > 0) {
      valid = verifyPasscode(body.passcode.trim());
    }

    if (!valid) {
      return NextResponse.json(
        { error: "Invalid administrator credentials." },
        { status: 401 }
      );
    }

    const proto = request.headers.get("x-forwarded-proto");
    const isHttps = proto === "https" || request.url.startsWith("https://");

    const token = await signAdminToken();
    const res = NextResponse.json({ authenticated: true });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return res;
  } catch {
    return NextResponse.json(
      { error: "Unable to process login request." },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
