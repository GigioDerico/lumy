import { z } from "zod";

export const UpdateSalonPlanSchema = z.object({
  salonId: z.string().uuid(),
  plan_id: z.enum(["basic", "pro", "enterprise"]).nullable(),
});

export type UpdateSalonPlanInput = z.infer<typeof UpdateSalonPlanSchema>;
