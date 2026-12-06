const WISHLIST_STORAGE_KEY = "swarna_device_wishlist_v2";
const WISHLIST_TOKEN_COOKIE = "swarna_wishlist_token";
const RECENTLY_VIEWED_KEY = "swarna_recent_ids_v1";
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const ONE_WEEK_SECONDS = 7 * 24 * 60 * 60;

export interface DeviceWishlistState {
  token: string;
  ids: string[];
  expiresAt: number;
}

function generateRandomToken(): string {
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    const num = 100000 + (arr[0] % 900000);
    return `SW-${num}`;
  }
  const num = Math.floor(100000 + Math.random() * 900000);
  return `SW-${num}`;
}

function setDeviceCookie(token: string): void {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${WISHLIST_TOKEN_COOKIE}=${encodeURIComponent(
      token
    )}; max-age=${ONE_WEEK_SECONDS}; path=/; SameSite=Lax`;
  } catch {
    // Ignore cookie errors if blocked
  }
}

function createFreshWishlist(): DeviceWishlistState {
  const token = generateRandomToken();
  const state: DeviceWishlistState = {
    token,
    ids: [],
    expiresAt: Date.now() + ONE_WEEK_MS,
  };
  saveDeviceWishlist(state);
  return state;
}

export function saveDeviceWishlist(state: DeviceWishlistState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(state));
    setDeviceCookie(state.token);
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Reads the device-only wishlist (no login, no database).
 * Automatically expires after 7 days (1 week) and issues a fresh random token.
 */
export function getDeviceWishlist(): DeviceWishlistState {
  if (typeof window === "undefined") {
    return { token: "SW-000000", ids: [], expiresAt: 0 };
  }
  try {
    const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) {
      return createFreshWishlist();
    }
    const parsed = JSON.parse(raw) as Partial<DeviceWishlistState>;
    if (
      !parsed ||
      typeof parsed.token !== "string" ||
      !Array.isArray(parsed.ids) ||
      typeof parsed.expiresAt !== "number" ||
      parsed.expiresAt <= Date.now()
    ) {
      return createFreshWishlist();
    }
    const cleanState: DeviceWishlistState = {
      token: parsed.token,
      ids: parsed.ids.filter((x): x is string => typeof x === "string"),
      expiresAt: parsed.expiresAt,
    };
    setDeviceCookie(cleanState.token);
    return cleanState;
  } catch {
    return createFreshWishlist();
  }
}

export function setDeviceWishlistIds(ids: string[]): DeviceWishlistState {
  const current = getDeviceWishlist();
  const next: DeviceWishlistState = {
    token: current.token,
    ids,
    expiresAt: Date.now() + ONE_WEEK_MS,
  };
  saveDeviceWishlist(next);
  return next;
}

export function clearDeviceWishlistIds(): DeviceWishlistState {
  const current = getDeviceWishlist();
  const next: DeviceWishlistState = {
    token: current.token,
    ids: [],
    expiresAt: Date.now() + ONE_WEEK_MS,
  };
  saveDeviceWishlist(next);
  return next;
}

export function getRecentlyViewedIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENTLY_VIEWED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

export function pushRecentlyViewedId(productId: string): string[] {
  if (typeof window === "undefined") return [];
  const existing = getRecentlyViewedIds().filter((id) => id !== productId);
  const next = [productId, ...existing].slice(0, 12);
  try {
    window.localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}
