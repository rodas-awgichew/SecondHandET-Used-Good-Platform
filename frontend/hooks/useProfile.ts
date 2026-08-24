"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { User } from "@/types";

interface UpdateProfilePayload {
  name?: string;
  email?: string;
  city?: string;
  avatar_url?: string;
}

interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateProfilePayload) => api.patch<User>("/users/me", payload),
    onSuccess: (updatedUser) => {
      // Every other hook in the app (useMe, the navbar, dashboard pages)
      // reads the current user from the ["me"] key — writing anywhere
      // else means those stay stale after a save.
      queryClient.setQueryData(["me"], updatedUser);
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (payload: ChangePasswordPayload) =>
      api.patch<{ message: string }>("/users/me/password", payload),
  });
}