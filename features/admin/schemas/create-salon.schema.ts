import { z } from "zod";

export const CreateSalonSchema = z.object({
  admin_name: z.string().trim().min(2, "Nome deve ter pelo menos 2 caracteres").max(255),
  name: z.string().trim().min(2, "Nome do salão deve ter pelo menos 2 caracteres").max(100),
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
  plan_id: z.enum(["basic", "pro", "enterprise"]).nullable(),
});

export type CreateSalonInput = z.infer<typeof CreateSalonSchema>;
