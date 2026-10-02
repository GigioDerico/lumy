import { z } from "zod";

export const updateProfileSchema = z.object({
  name: z.string().min(2, "Mínimo 2 caracteres").max(100, "Máximo 100 caracteres").trim(),
  avatar_url: z.string().url("URL inválida").optional().or(z.literal("")),
});

export const updateSalonSchema = z.object({
  professional_service_prices_visible: z.boolean().optional(),
  name: z.string().min(2, "Mínimo 2 caracteres").max(200, "Máximo 200 caracteres").trim(),
});

export const changePasswordSchema = z
  .object({
    password: z.string().min(8, "Mínimo 8 caracteres"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Senhas não coincidem",
    path: ["confirmPassword"],
  });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdateSalonInput = z.infer<typeof updateSalonSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
