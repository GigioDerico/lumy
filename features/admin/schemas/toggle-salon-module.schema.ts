import { z } from "zod";

export const ToggleSalonModuleSchema = z.object({
  salonId: z.string().uuid(),
  moduleKey: z.string().min(1),
  enabled: z.boolean(),
});

export type ToggleSalonModuleInput = z.infer<typeof ToggleSalonModuleSchema>;
