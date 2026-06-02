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
  phone: z
    .string()
    .trim()
    .regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "Informe um telefone válido.")
    .optional()
    .or(z.literal("")),
  role: z.enum(["admin", "professional", "receptionist"], {
    error: "Selecione uma função válida.",
  }),
  commission_rate: z
    .number()
    .min(0, "Comissão não pode ser negativa.")
    .max(100, "Comissão não pode passar de 100%.")
    .optional(),
});

export type CreateUserFormValues = z.infer<typeof CreateUserSchema>;

export const UpdateUserSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, "Nome deve ter ao menos 3 caracteres.")
      .max(255, "Nome deve ter no máximo 255 caracteres.")
      .optional(),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Informe um e-mail válido.")
      .max(255, "E-mail deve ter no máximo 255 caracteres.")
      .optional(),
    phone: z
      .string()
      .trim()
      .regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "Informe um telefone válido.")
      .optional()
      .or(z.literal(""))
      .or(z.null()),
    role: z.enum(["admin", "professional", "receptionist"]).optional(),
    is_active: z.boolean().optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "Informe ao menos um campo para atualizar.",
  });

export type UpdateUserFormValues = z.infer<typeof UpdateUserSchema>;
