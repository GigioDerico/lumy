import { z } from "zod";
import {
  BUSINESS_TYPES,
  VISUAL_THEMES,
} from "@/features/establishment-theme/theme";

export const UpdateSalonIdentitySchema = z.object({
  salonId: z.string().uuid(),
  business_type: z.enum(BUSINESS_TYPES),
  visual_theme: z.enum(VISUAL_THEMES),
});

export type UpdateSalonIdentityInput = z.infer<typeof UpdateSalonIdentitySchema>;
