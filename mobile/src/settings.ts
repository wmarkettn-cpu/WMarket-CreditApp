import { useQuery } from "@tanstack/react-query";

import { api } from "@/src/api";
import { ShopSettings } from "@/src/types";

export const useSettings = () => useQuery({ queryKey: ["settings"], queryFn: () => api<ShopSettings>("/settings") });
