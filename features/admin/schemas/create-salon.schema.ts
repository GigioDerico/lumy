import { z } from "zod";

export const CreateSalonSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres").max(100),
  email: z.string().email("E-mail inválido"),
  plan_id: z.enum(["basic", "pro", "enterprise"]).nullable(),
});

export type CreateSalonInput = z.infer<typeof CreateSalonSchema>;
