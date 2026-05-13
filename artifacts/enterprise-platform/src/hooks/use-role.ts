import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@clerk/react";

export type Role = "admin" | "manager" | "employee";

export interface AuthCtx {
  clerkUserId: string;
  role: Role;
  departmentId: number | null;
  employeeId: number | null;
}

export function useRole() {
  const { isSignedIn } = useAuth();
  const { data, isLoading } = useQuery<AuthCtx>({
    queryKey: ["me-role"],
    queryFn: async () => {
      const res = await fetch("/api/me/role", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch role");
      return res.json();
    },
    enabled: !!isSignedIn,
    staleTime: 60_000,
  });

  return {
    role: data?.role ?? null,
    departmentId: data?.departmentId ?? null,
    employeeId: data?.employeeId ?? null,
    isAdmin: data?.role === "admin",
    isManager: data?.role === "manager",
    isEmployee: data?.role === "employee",
    isLoading,
  };
}
