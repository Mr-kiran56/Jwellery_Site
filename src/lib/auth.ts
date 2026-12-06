import crypto from "crypto";
import { cookies } from "next/headers";
import { getSupabaseAdminClient, isSupabaseAdminConfigured } from "./supabase";

export const ADMIN_COOKIE_NAME = "swarna_admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

function getSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    "swarna-fallback-dev-secret-change-in-env-local"
  );
}

export function getExpectedPasscode(): string {
  return process.env.ADMIN_PASSCODE || "goldadmin53";
}

interface SessionPayload {
  role: "admin";
  iat: number;
  exp: number;
}

export function signAdminToken(): string {
  const payload: SessionPayload = {
    role: "admin",
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyAdminToken(token: string | undefined | null): boolean {
  if (!token || !token.includes(".")) return false;
  const [encoded, providedSig] = token.split(".");
  if (!encoded || !providedSig) return false;

  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return false;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    return parsed.role === "admin" && typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export function verifyPasscode(input: string): boolean {
  const expected = getExpectedPasscode();
  const a = Buffer.from(input);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function verifySupabaseAdminEmailPassword(
  email: string,
  password: string
): Promise<boolean> {
  if (!isSupabaseAdminConfigured()) return false;
  const client = getSupabaseAdminClient();
  if (!client) return false;

  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (error || !data.user) return false;

  const { data: profile } = await client
    .from("admin_profiles")
    .select("id, is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  return Boolean(profile?.is_active);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  try {
    const store = await cookies();
    const token = store.get(ADMIN_COOKIE_NAME)?.value;
    return verifyAdminToken(token);
  } catch {
    return false;
  }
}
