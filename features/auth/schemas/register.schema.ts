import { z } from "zod";

export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z\d]).{8,}$/;

export const RegisterSchema = z
  .object({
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
    password: z
      .string()
      .min(8, "Senha deve ter no mínimo 8 caracteres.")
      .max(255, "Senha deve ter no máximo 255 caracteres.")
      .regex(
        PASSWORD_REGEX,
        "A senha deve ter 8+ caracteres, maiúscula, minúscula, número e símbolo."
      ),
    confirm_password: z.string().min(1, "Confirme sua senha."),
    salon_name: z
      .string()
      .trim()
      .min(3, "Nome do estabelecimento deve ter ao menos 3 caracteres.")
      .max(255, "Nome do estabelecimento deve ter no máximo 255 caracteres."),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "As senhas não coincidem.",
    path: ["confirm_password"],
  });

export type RegisterInput = z.infer<typeof RegisterSchema>;
