export type DetailPopupMode = "view" | "edit";

export function hasDraftChanges<T>(initial: T, draft: T): boolean {
  return JSON.stringify(initial) !== JSON.stringify(draft);
}
