import { unstable_rethrow } from "next/navigation";

export function rethrowNextNavigationError(error: unknown) {
  unstable_rethrow(error);
}
