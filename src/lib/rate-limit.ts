// shortcut: per-instance memory window; pair with Vercel WAF/Upstash for strict global limits across warm instances
const buckets = new Map<string, number[]>();

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

export function checkRateLimit(
  bucket: string,
  key: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const mapKey = `${bucket}:${key}`;
  const recent = (buckets.get(mapKey) || []).filter((ts) => now - ts < windowMs);

  if (recent.length >= maxRequests) {
    buckets.set(mapKey, recent);
    return false;
  }

  recent.push(now);
  buckets.set(mapKey, recent);

  // Prevent unbounded map growth across long-lived Fluid Compute instances
  if (buckets.size > 5000) {
    for (const [k, times] of buckets) {
      if (times.every((ts) => now - ts >= windowMs)) {
        buckets.delete(k);
      }
    }
  }

  return true;
}
