import { cookies } from "next/headers";
import { getSupabaseAdminClient, isSupabaseAdminConfigured } from "./supabase";

export const ADMIN_COOKIE_NAME = "swarna_admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function getSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    "simhachala-fallback-dev-secret-set-env-in-production"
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

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array | null {
  try {
    const padded = str.replace(/-/g, "+").replace(/_/g, "/") +
      "=".repeat((4 - (str.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function computeHmacSha256(message: string, secret: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, textEncoder.encode(message));
  return new Uint8Array(sig);
}

export async function signAdminToken(): Promise<string> {
  const payload: SessionPayload = {
    role: "admin",
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const sig = toBase64Url(await computeHmacSha256(encoded, getSecret()));
  return `${encoded}.${sig}`;
}

export async function verifyAdminToken(
  token: string | undefined | null
): Promise<boolean> {
  if (!token || !token.includes(".")) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return false;

  const providedBytes = fromBase64Url(providedSig);
  if (!providedBytes) return false;

  const expectedBytes = await computeHmacSha256(encoded, getSecret());
  if (!timingSafeEqualBytes(providedBytes, expectedBytes)) {
    return false;
  }

  try {
    const payloadBytes = fromBase64Url(encoded);
    if (!payloadBytes) return false;
    const parsed = JSON.parse(textDecoder.decode(payloadBytes)) as SessionPayload;
    return (
      parsed.role === "admin" &&
      typeof parsed.exp === "number" &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export function verifyPasscode(input: string): boolean {
  const a = textEncoder.encode(input);
  const b = textEncoder.encode(getExpectedPasscode());
  return timingSafeEqualBytes(a, b);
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
    return await verifyAdminToken(token);
  } catch {
    return false;
  }
}
