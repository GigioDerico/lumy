"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { UpdateCustomerPayload, UpdatedCustomer } from "../types";

type UpdateCustomerInput = {
  id: string;
  payload: UpdateCustomerPayload;
};

async function updateCustomer({
  id,
  payload,
}: UpdateCustomerInput): Promise<UpdatedCustomer> {
  const response = await fetch(`/api/customers/${id}`, {
    method:  "PUT",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(payload),
  });

  if (response.status === 409) throw new Error("duplicate_email");
  if (response.status === 404) throw new Error("not_found");
  if (response.status === 400) throw new Error("validation_error");
  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 403) throw new Error("forbidden");
  if (!response.ok) throw new Error("update_error");

  return response.json() as Promise<UpdatedCustomer>;
}

export function useUpdateCustomer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateCustomer,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
  });
}
