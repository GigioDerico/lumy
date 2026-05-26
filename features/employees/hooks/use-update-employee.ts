"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { UpdateEmployeePayload, UpdatedEmployee } from "../types";

type UpdateEmployeeInput = {
  id: number;
  payload: UpdateEmployeePayload;
};

async function updateEmployee({ id, payload }: UpdateEmployeeInput): Promise<UpdatedEmployee> {
  const response = await fetch(`/api/employees/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (response.status === 400) throw new Error("validation_error");
  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 403) throw new Error("forbidden");
  if (response.status === 404) throw new Error("not_found");
  if (response.status === 422) throw new Error("user_not_found");
  if (response.status === 409) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(payload?.error ?? "duplicate_email");
  }
  if (!response.ok) throw new Error("update_employee_error");

  return response.json() as Promise<UpdatedEmployee>;
}

export function useUpdateEmployee() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateEmployee,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["employees"] });
      void queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });
}
