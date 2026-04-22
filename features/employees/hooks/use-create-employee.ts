"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CreateEmployeePayload, CreatedEmployee } from "../types";

async function createEmployee(payload: CreateEmployeePayload): Promise<CreatedEmployee> {
  const response = await fetch("/api/employees", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (response.status === 400) throw new Error("validation_error");
  if (response.status === 401) throw new Error("unauthorized");
  if (response.status === 403) throw new Error("forbidden");
  if (response.status === 422) throw new Error("user_not_found");
  if (response.status === 409) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(payload?.error === "duplicate_user" ? "duplicate_user" : "duplicate_email");
  }
  if (!response.ok) throw new Error("create_employee_error");

  return response.json() as Promise<CreatedEmployee>;
}

export function useCreateEmployee() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createEmployee,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["employees"] });
    },
  });
}
