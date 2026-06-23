const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export function parseTurnstileResult(json: unknown): boolean {
  return Boolean(json && typeof json === "object" && (json as { success?: boolean }).success === true);
}

export async function verifyTurnstile(token: string, ip?: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) throw new Error("Missing TURNSTILE_SECRET_KEY");
  if (!token) return false;

  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);

  const res = await fetch(VERIFY_URL, { method: "POST", body });
  if (!res.ok) return false;
  return parseTurnstileResult(await res.json().catch(() => null));
}
