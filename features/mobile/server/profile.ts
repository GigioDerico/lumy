export function validateProfileUpdate(input: { name: unknown; phone: unknown }) {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  if (name.length < 2) throw new Error("name_required");
  if (phone.length > 30) throw new Error("phone_too_long");
  return { name, phone: phone || null };
}

export function validateProfilePhoto(file: { size: number; type: string }):
  | { ok: true }
  | { ok: false; error: "file_too_large" | "invalid_file_type" } {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return { ok: false, error: "invalid_file_type" };
  }
  if (file.size > 2 * 1024 * 1024) return { ok: false, error: "file_too_large" };
  return { ok: true };
}

export function extensionFromMime(type: string) {
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  return "jpg";
}

export function buildAvatarPath(input: { salonId: string; employeeId: string; extension: string }) {
  return `${input.salonId}/employees/${input.employeeId}/avatar.${input.extension}`;
}
