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
  salon_id: string;
  name: string;
  role: UserRole;
  is_active: boolean;
};

export const errorMessages: Record<LoginError, string> = {
  INVALID_CREDENTIALS: "Preencha e-mail e senha para continuar.",
  UNAUTHORIZED: "E-mail ou senha incorretos.",
  USER_NOT_FOUND: "E-mail ou senha incorretos.",
  USER_INACTIVE: "Sua conta está inativa. Contate o administrador.",
  SERVER_ERROR: "Ocorreu um erro. Tente novamente em instantes.",
};
