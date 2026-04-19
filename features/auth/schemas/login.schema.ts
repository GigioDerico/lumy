import { z } from "zod";

export const LoginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Informe um e-mail válido.")
    .max(255, "E-mail deve ter no máximo 255 caracteres."),
  password: z
    .string()
    .min(6, "Senha deve ter no mínimo 6 caracteres.")
    .max(255, "Senha deve ter no máximo 255 caracteres."),
});

export type LoginInput = z.infer<typeof LoginSchema>;
