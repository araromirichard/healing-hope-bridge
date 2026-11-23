import { headers } from "next/headers";

// In-memory, per server process. Enough to blunt form spam on a single instance;
// move to a shared store if the site is ever run on several instances.
const hits = new Map<string, number[]>();

export function isRateLimited(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    for (const [k, times] of hits) if (times.every((t) => now - t >= windowMs)) hits.delete(k);
  }
  return false;
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/** True when this visitor has submitted a public form too often. */
export async function formRateLimited(form: string, limit = 8, windowMs = 10 * 60 * 1000) {
  return isRateLimited(`${form}:${await clientIp()}`, limit, windowMs);
}
