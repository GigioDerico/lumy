import { z } from "zod";

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z\d]).{8,}$/;

export const ForgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Informe um e-mail válido.")
    .max(255, "E-mail deve ter no máximo 255 caracteres."),
});

export const ResetPasswordSchema = z
  .object({
    new_password: z
      .string()
      .min(8, "Senha deve ter no mínimo 8 caracteres.")
      .max(255, "Senha deve ter no máximo 255 caracteres.")
      .regex(
        PASSWORD_REGEX,
        "A senha deve ter 8+ caracteres, maiúscula, minúscula, número e símbolo."
      ),
    confirm_password: z.string().min(1, "Confirme sua nova senha."),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "As senhas não coincidem.",
    path: ["confirm_password"],
  });

export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;
