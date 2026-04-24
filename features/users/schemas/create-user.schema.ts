import { z } from "zod";

export const CreateUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Nome deve ter ao menos 3 caracteres.")
    .max(255, "Nome deve ter no máximo 255 caracteres."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Informe um e-mail válido.")
    .max(255, "E-mail deve ter no máximo 255 caracteres."),
  role: z.enum(["admin", "professional", "receptionist"], {
    error: "Selecione uma função válida.",
  }),
});

export type CreateUserFormValues = z.infer<typeof CreateUserSchema>;

export const UpdateUserSchema = z
  .object({
    role: z.enum(["admin", "professional", "receptionist"]).optional(),
    is_active: z.boolean().optional(),
  })
  .refine((data) => data.role !== undefined || data.is_active !== undefined, {
    message: "Informe ao menos um campo para atualizar.",
  });

export type UpdateUserFormValues = z.infer<typeof UpdateUserSchema>;
