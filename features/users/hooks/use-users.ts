"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import type { UsersResponse } from "../types";

const USERS_QUERY_KEY = ["users"] as const;

async function fetchUsers(): Promise<UsersResponse> {
  const response = await fetch("/api/users");
  if (!response.ok) {
    throw new Error("Erro ao carregar usuários.");
  }
  return response.json() as Promise<UsersResponse>;
}

export function useUsers() {
  return useQuery({
    queryKey: USERS_QUERY_KEY,
    queryFn: fetchUsers,
  });
}

export function useInvalidateUsers() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
}
