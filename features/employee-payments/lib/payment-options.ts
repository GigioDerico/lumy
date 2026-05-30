export const PAYMENT_METHODS = ["Dinheiro", "PIX", "Cartão"] as const;

export type EmployeePaymentMethod = (typeof PAYMENT_METHODS)[number];

interface RawPayClosureOptions {
  createExpense?: boolean;
  registerCashOutflow?: boolean;
  paymentMethod?: string | null;
}

export interface PayClosureOptions {
  createExpense: boolean;
  registerCashOutflow: boolean;
  paymentMethod: EmployeePaymentMethod | null;
}

export function normalizePaymentMethod(value: string | null | undefined): EmployeePaymentMethod | null {
  if (!value) return null;
  if (value === "Cartao") return "Cartão";
  if ((PAYMENT_METHODS as readonly string[]).includes(value)) return value as EmployeePaymentMethod;
  throw new Error("invalid_payment_method");
}

export function buildPayClosureOptions(options: RawPayClosureOptions): PayClosureOptions {
  const registerCashOutflow = options.registerCashOutflow ?? false;
  const paymentMethod = normalizePaymentMethod(options.paymentMethod);

  if (registerCashOutflow && !paymentMethod) {
    throw new Error("payment_method_required");
  }

  return {
    createExpense: options.createExpense ?? true,
    registerCashOutflow,
    paymentMethod: registerCashOutflow ? paymentMethod : null,
  };
}
