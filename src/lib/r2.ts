const encoder = new TextEncoder();

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

export function getR2Config(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() || "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() || "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() || "";
  const bucketName = process.env.R2_BUCKET_NAME?.trim() || "";
  const publicUrl = (process.env.R2_PUBLIC_URL?.trim() || "").replace(/\/+$/, "");

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
    return null;
  }
  return { accountId, accessKeyId, secretAccessKey, bucketName, publicUrl };
}

export function isR2Configured(): boolean {
  return getR2Config() !== null;
}

export function getR2PublicUrl(storagePath: string): string {
  const cleanKey = storagePath.replace(/^\/+/, "");
  const cfg = getR2Config();
  if (cfg?.publicUrl) {
    return `${cfg.publicUrl}/${cleanKey}`;
  }
  // Safe fallback if R2_PUBLIC_URL hasn't been enabled yet;
  // automatically switches to direct CDN once R2_PUBLIC_URL is set.
  return `/api/media/${cleanKey}`;
}

export function resolveMediaUrl(url: string, storagePath?: string): string {
  const cfg = getR2Config();
  if (cfg?.publicUrl && storagePath) {
    const cleanKey = storagePath.replace(/^\/+/, "");
    if (
      !url ||
      url.startsWith("/api/media/") ||
      url.includes(".r2.cloudflarestorage.com")
    ) {
      return `${cfg.publicUrl}/${cleanKey}`;
    }
  }
  return url;
}

function toHex(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let out = "";
  for (let i = 0; i < view.length; i++) {
    out += view[i].toString(16).padStart(2, "0");
  }
  return out;
}

async function sha256Hex(data: BufferSource): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", data);
  return toHex(digest);
}

async function hmacRaw(
  keyBytes: BufferSource,
  data: string
): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return crypto.subtle.sign("HMAC", key, encoder.encode(data));
}

async function getSigningKey(
  secretKey: string,
  dateStamp: string,
  region = "auto",
  service = "s3"
): Promise<ArrayBuffer> {
  const kDate = await hmacRaw(encoder.encode(`AWS4${secretKey}`), dateStamp);
  const kRegion = await hmacRaw(kDate, region);
  const kService = await hmacRaw(kRegion, service);
  return hmacRaw(kService, "aws4_request");
}

function encodeRfc3986(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodeS3Path(key: string): string {
  return key
    .replace(/^\/+/, "")
    .split("/")
    .map((seg) => encodeRfc3986(seg))
    .join("/");
}

function getAmzDates(now = new Date()): { amzDate: string; dateStamp: string } {
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

export async function createR2PresignedPutUrl(params: {
  storagePath: string;
  contentType: string;
  cacheControl?: string;
  expiresInSeconds?: number;
}): Promise<{ uploadUrl: string; publicUrl: string; storagePath: string }> {
  const cfg = getR2Config();
  if (!cfg) {
    throw new Error("Cloudflare R2 credentials are not configured.");
  }

  const expires = Math.min(300, Math.max(30, params.expiresInSeconds ?? 120));
  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const cleanKey = params.storagePath.replace(/^\/+/, "");
  const canonicalUri = `/${encodeRfc3986(cfg.bucketName)}/${encodeS3Path(cleanKey)}`;
  const { amzDate, dateStamp } = getAmzDates();
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;

  const queryParams: Array<[string, string]> = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${cfg.accessKeyId}/${credentialScope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(expires)],
    ["X-Amz-SignedHeaders", "content-type;host"],
  ];
  queryParams.sort((a, b) => a[0].localeCompare(b[0]));

  const canonicalQueryString = queryParams
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join("&");

  const canonicalHeaders =
    `content-type:${params.contentType}\n` + `host:${host}\n`;
  const canonicalRequest = [
    "PUT",
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    "content-type;host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const canonicalHash = await sha256Hex(encoder.encode(canonicalRequest));
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    canonicalHash,
  ].join("\n");

  const signingKey = await getSigningKey(cfg.secretAccessKey, dateStamp);
  const signature = toHex(await hmacRaw(signingKey, stringToSign));

  const uploadUrl = `https://${host}${canonicalUri}?${canonicalQueryString}&X-Amz-Signature=${signature}`;
  return {
    uploadUrl,
    publicUrl: getR2PublicUrl(cleanKey),
    storagePath: cleanKey,
  };
}

async function signedR2Fetch(params: {
  method: "GET" | "PUT" | "DELETE" | "HEAD";
  storagePath: string;
  body?: Uint8Array;
  contentType?: string;
  cacheControl?: string;
  rangeHeader?: string | null;
}): Promise<Response> {
  const cfg = getR2Config();
  if (!cfg) {
    throw new Error("Cloudflare R2 is not configured.");
  }

  const host = `${cfg.accountId}.r2.cloudflarestorage.com`;
  const cleanKey = params.storagePath.replace(/^\/+/, "");
  const canonicalUri = `/${encodeRfc3986(cfg.bucketName)}/${encodeS3Path(cleanKey)}`;
  const { amzDate, dateStamp } = getAmzDates();
  const credentialScope = `${dateStamp}/auto/s3/aws4_request`;

  const payloadHash = params.body
    ? await sha256Hex(new Uint8Array(params.body))
    : await sha256Hex(new Uint8Array(0));

  const headerPairs: Array<[string, string]> = [
    ["host", host],
    ["x-amz-content-sha256", payloadHash],
    ["x-amz-date", amzDate],
  ];
  if (params.cacheControl) {
    headerPairs.push(["cache-control", params.cacheControl]);
  }
  if (params.contentType) {
    headerPairs.push(["content-type", params.contentType]);
  }
  if (params.rangeHeader) {
    headerPairs.push(["range", params.rangeHeader]);
  }
  headerPairs.sort((a, b) => a[0].localeCompare(b[0]));

  const canonicalHeaders = headerPairs
    .map(([k, v]) => `${k}:${v}\n`)
    .join("");
  const signedHeaders = headerPairs.map(([k]) => k).join(";");

  const canonicalRequest = [
    params.method,
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    await sha256Hex(encoder.encode(canonicalRequest)),
  ].join("\n");

  const signingKey = await getSigningKey(cfg.secretAccessKey, dateStamp);
  const signature = toHex(await hmacRaw(signingKey, stringToSign));

  const requestHeaders = new Headers();
  for (const [k, v] of headerPairs) {
    if (k !== "host") requestHeaders.set(k, v);
  }
  requestHeaders.set(
    "Authorization",
    `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
  );

  const fetchBody = params.body
    ? (params.body.buffer.slice(
        params.body.byteOffset,
        params.body.byteOffset + params.body.byteLength
      ) as ArrayBuffer)
    : undefined;

  return fetch(`https://${host}${canonicalUri}`, {
    method: params.method,
    headers: requestHeaders,
    body: fetchBody,
  });
}

export async function putR2Object(params: {
  storagePath: string;
  body: Uint8Array;
  contentType: string;
  cacheControl?: string;
}): Promise<{ image_url: string; storage_path: string }> {
  const cleanKey = params.storagePath.replace(/^\/+/, "");
  const res = await signedR2Fetch({
    method: "PUT",
    storagePath: cleanKey,
    body: params.body,
    contentType: params.contentType,
    cacheControl: params.cacheControl || "public, max-age=31536000, immutable",
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`R2 upload failed (${res.status}): ${txt.slice(0, 180)}`);
  }
  return {
    image_url: getR2PublicUrl(cleanKey),
    storage_path: cleanKey,
  };
}

export async function getR2ObjectResponse(
  storagePath: string,
  rangeHeader?: string | null
): Promise<Response> {
  return signedR2Fetch({
    method: "GET",
    storagePath,
    rangeHeader,
  });
}

export async function deleteR2Objects(storagePaths: string[]): Promise<void> {
  if (!isR2Configured()) return;
  const uniquePaths = Array.from(
    new Set(
      storagePaths
        .map((p) => p?.trim().replace(/^\/+/, ""))
        .filter((p): p is string => Boolean(p))
    )
  );
  await Promise.allSettled(
    uniquePaths.map((storagePath) =>
      signedR2Fetch({
        method: "DELETE",
        storagePath,
      })
    )
  );
}
