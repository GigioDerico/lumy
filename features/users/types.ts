export type UserRole = "admin" | "professional" | "receptionist";

export type UserProfile = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  invite_pending: boolean;
  created_at: string;
  employee: {
    id: number;
    name: string;
    email: string | null;
    phone: string | null;
    commission_rate: number;
    user_id: number | null;
  } | null;
};

export type UsersResponse = {
  users: UserProfile[];
};

export type CreateUserInput = {
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  commission_rate?: number;
};

export type UpdateUserInput = {
  name?: string;
  email?: string;
  phone?: string | null;
  role?: UserRole;
  is_active?: boolean;
};

export type CreateUserError =
  | "EMAIL_ALREADY_EXISTS"
  | "INVITE_FAILED"
  | "UNAUTHORIZED"
  | "VALIDATION_ERROR"
  | "SERVER_ERROR";

export type UpdateUserError =
  | "USER_NOT_FOUND"
  | "LAST_ADMIN_PROTECTED"
  | "EMAIL_ALREADY_EXISTS"
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "SERVER_ERROR";

export type DeleteUserError =
  | "USER_NOT_FOUND"
  | "LAST_ADMIN_PROTECTED"
  | "UNAUTHORIZED"
  | "SERVER_ERROR";

export type ResendInviteError =
  | "USER_NOT_FOUND"
  | "INVITE_NOT_PENDING"
  | "UNAUTHORIZED"
  | "SERVER_ERROR";

export type SendPasswordResetError =
  | "USER_NOT_FOUND"
  | "UNAUTHORIZED"
  | "RATE_LIMITED"
  | "SERVER_ERROR";

export type ActionResult<TError extends string> =
  | { success: true }
  | { success: false; error: TError };
