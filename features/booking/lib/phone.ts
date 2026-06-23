export function normalizePhone(input: string): string {
  return (input ?? "").replace(/\D/g, "");
}

export function maskPhone(input: string): string {
  const d = normalizePhone(input).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

// Celular BR: 11 dígitos (DDD + 9 + 8) com 9º dígito = 9
export function isValidMobile(input: string): boolean {
  const d = normalizePhone(input);
  return /^\d{2}9\d{8}$/.test(d);
}
