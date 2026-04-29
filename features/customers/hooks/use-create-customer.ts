"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CreateCustomerPayload, CreatedCustomer } from "../types";

async function createCustomer(payload: CreateCustomerPayload): Promise<CreatedCustomer> {
  const response = await fetch("/api/customers", {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(payload),
  });

  if (response.status === 409) throw new Error("duplicate_email");
  if (response.status === 400) throw new Error("validation_error");
  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 403) throw new Error("forbidden");
  if (!response.ok) throw new Error("create_error");

  return response.json() as Promise<CreatedCustomer>;
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createCustomer,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
  });
}
