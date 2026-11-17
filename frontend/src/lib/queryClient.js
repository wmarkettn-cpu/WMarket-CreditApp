import { QueryClient, useQuery } from "@tanstack/react-query";

import { api, ApiError } from "@/lib/api";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Never retry client errors (404/401/400); retry network/server errors twice.
      retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
      refetchOnWindowFocus: false,
    },
  },
});

export const useSettings = () => useQuery({ queryKey: ["settings"], queryFn: () => api("/settings") });
