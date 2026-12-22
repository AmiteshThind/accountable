import { useQuery } from "@tanstack/react-query";
import { api } from "../../shared/api/client";
import { queryKeys } from "../../shared/api/queryKeys";
import type { Dashboard } from "../../shared/api/types";

/** H7: every dashboard figure in one request, fresh on each visit. */
export function useDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => api.get<Dashboard>("/dashboard"),
    staleTime: 0,
    refetchOnMount: "always",
  });
}
