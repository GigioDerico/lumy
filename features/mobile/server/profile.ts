export function validateProfileUpdate(input: { name: unknown; phone: unknown }) {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  if (name.length < 2) throw new Error("name_required");
  if (phone.length > 30) throw new Error("phone_too_long");
  return { name, phone: phone || null };
}

export function validateProfilePhoto(file: { size: number; type: string }):
  | { ok: true }
  | { ok: false; error: "file_too_large" | "invalid_file_type" | "invalid_file_size" } {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return { ok: false, error: "invalid_file_type" };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) return { ok: false, error: "invalid_file_size" };
  if (file.size > 2 * 1024 * 1024) return { ok: false, error: "file_too_large" };
  return { ok: true };
}

export function extensionFromMime(type: string) {
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  if (type === "image/jpeg") return "jpg";
  throw new Error("invalid_file_type");
}

export function buildAvatarPath(input: { salonId: string; employeeId: string; extension: string }) {
  if (!isSafePathSegment(input.salonId) || !isSafePathSegment(input.employeeId) || !isSafeExtension(input.extension)) {
    throw new Error("invalid_avatar_path");
  }
  return `${input.salonId}/employees/${input.employeeId}/avatar.${input.extension}`;
}

function isSafePathSegment(value: string) {
  return value.length > 0 && !value.includes("/") && !value.includes("\\");
}

function isSafeExtension(value: string) {
  return /^[a-z0-9]+$/i.test(value);
}
