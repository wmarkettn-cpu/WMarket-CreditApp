// One QueryClient for the whole app; the provider in app/_layout.tsx uses
// this instance. Import it for cache calls outside components.
import { QueryClient } from "@tanstack/react-query";

import { ApiError } from "@/src/api";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Never retry client errors (404/401/400); retry network/server errors twice.
      retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
    },
  },
});
