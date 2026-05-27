export type LoginError =
  | "INVALID_CREDENTIALS"
  | "UNAUTHORIZED"
  | "USER_NOT_FOUND"
  | "USER_INACTIVE"
  | "SERVER_ERROR";

export type LoginResult =
  | { success: true }
  | { success: false; error: LoginError };

export type UserRole = "admin" | "professional" | "receptionist";

export type UserProfile = {
  user_id: string;
  salon_id: string | null;
  name: string;
  role: UserRole;
  is_active: boolean;
  is_platform_admin: boolean;
};

export const errorMessages: Record<LoginError, string> = {
  INVALID_CREDENTIALS: "Preencha e-mail e senha para continuar.",
  UNAUTHORIZED: "E-mail ou senha incorretos.",
  USER_NOT_FOUND: "E-mail ou senha incorretos.",
  USER_INACTIVE: "Sua conta está inativa. Contate o administrador.",
  SERVER_ERROR: "Ocorreu um erro. Tente novamente em instantes.",
};

export type RegisterError =
  | "VALIDATION_ERROR"
  | "EMAIL_ALREADY_EXISTS"
  | "INVALID_PASSWORD_STRENGTH"
  | "SERVER_ERROR";

export type RegisterResult =
  | { success: true }
  | { success: false; error: RegisterError };

export const registerErrorMessages: Record<RegisterError, string> = {
  VALIDATION_ERROR: "Verifique os campos destacados.",
  EMAIL_ALREADY_EXISTS: "Este e-mail já está cadastrado. Faça login ou use outro e-mail.",
  INVALID_PASSWORD_STRENGTH:
    "A senha deve ter 8+ caracteres, maiúscula, minúscula, número e símbolo.",
  SERVER_ERROR: "Não foi possível criar sua conta. Tente novamente.",
};

export type PasswordResetRequestResult =
  | { success: true }
  | { success: false; error: "SERVER_ERROR" };

export type ResetPasswordError =
  | "VALIDATION_ERROR"
  | "INVALID_SESSION"
  | "USER_INACTIVE"
  | "SERVER_ERROR";

export type PasswordResetConfirmResult =
  | { success: true }
  | { success: false; error: ResetPasswordError };

export const resetPasswordErrorMessages: Record<ResetPasswordError, string> = {
  VALIDATION_ERROR: "Verifique os campos destacados.",
  INVALID_SESSION: "Link expirado ou inválido. Solicite um novo link.",
  USER_INACTIVE: "Sua conta está inativa. Contate o administrador.",
  SERVER_ERROR: "Não foi possível atualizar a senha. Tente novamente.",
};

export const passwordResetRequestSuccessMessage =
  "Se este e-mail estiver cadastrado, você receberá um link de redefinição em instantes.";
