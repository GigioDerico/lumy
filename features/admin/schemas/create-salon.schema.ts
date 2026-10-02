import { z } from "zod";
import {
  BUSINESS_TYPES,
  DEFAULT_BUSINESS_TYPE,
  DEFAULT_VISUAL_THEME,
  VISUAL_THEMES,
} from "@/features/establishment-theme/theme";

export const CreateSalonSchema = z.object({
  admin_name: z.string().trim().min(2, "Nome deve ter pelo menos 2 caracteres").max(255),
  name: z.string().trim().min(2, "Nome da empresa deve ter pelo menos 2 caracteres").max(100),
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
  plan_id: z.enum(["basic", "pro", "enterprise"]).nullable(),
  business_type: z.enum(BUSINESS_TYPES).default(DEFAULT_BUSINESS_TYPE),
  visual_theme: z.enum(VISUAL_THEMES).default(DEFAULT_VISUAL_THEME),
});

export type CreateSalonInput = z.infer<typeof CreateSalonSchema>;
