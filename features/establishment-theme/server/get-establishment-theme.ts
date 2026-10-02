import "server-only";

import { cache } from "react";
import { createServerClient } from "@/lib/supabase/server";
import { resolveVisualTheme, type VisualTheme } from "../theme";

/** Request-deduplicated lookup. The salon ID is always part of the cache key. */
export const getEstablishmentTheme = cache(
  async (salonId: string): Promise<VisualTheme> => {
    const supabase = await createServerClient();
    const { data, error } = await supabase
      .from("salons")
      .select("visual_theme")
      .eq("id", salonId)
      .maybeSingle<{ visual_theme: string | null }>();

    if (error) {
      // Supabase codes are useful for diagnostics and do not contain row data.
      console.error("Unable to load establishment visual theme", {
        code: error.code,
      });
      throw new Error("Unable to load establishment visual theme");
    }

    return resolveVisualTheme(data?.visual_theme);
  },
);
