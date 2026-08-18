import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, setTokens, clearTokens } from "@/lib/api";
import { LoginInput, RegisterInput } from "@/lib/schemas";
import { User } from "@/types";

interface LoginResponse {
  access_token: string;
  refresh_token: string;
  user: User;
}

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => api.get<User>("/auth/me"),
    retry: false,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: LoginInput) => api.post<LoginResponse>("/auth/login", data),
    onSuccess: (res) => {
      setTokens(res.access_token, res.refresh_token);
      qc.setQueryData(["me"], res.user);
    },
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: (data: RegisterInput) => api.post<User>("/auth/register", data),
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return () => {
    clearTokens();
    qc.setQueryData(["me"], null);
  };
}