// Rate-limit in-memory. LIMITAÇÃO: por instância (serverless = múltiplas).
// Turnstile é a defesa primária anti-bot; trocar por Upstash/Vercel KV em prod.
interface Options {
  limit: number;
  windowMs: number;
}

export function createRateLimiter({ limit, windowMs }: Options) {
  const hits = new Map<string, number[]>();
  return {
    check(key: string): boolean {
      const now = Date.now();
      const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (arr.length >= limit) {
        hits.set(key, arr);
        return false;
      }
      arr.push(now);
      hits.set(key, arr);
      return true;
    },
  };
}
