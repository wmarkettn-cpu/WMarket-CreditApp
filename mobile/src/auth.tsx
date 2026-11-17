import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { api, onUnauthorized, setToken } from "@/src/api";
import { queryClient } from "@/src/query-client";

type Status = "loading" | "error" | "setup" | "locked" | "unlocked";

type AuthValue = {
  status: Status;
  submitPin: (pin: string) => Promise<void>;
  retry: () => void;
  lock: () => void;
};

const RELOCK_MS = 60_000;
const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const statusRef = useRef<Status>("loading");
  statusRef.current = status;
  const bgAt = useRef<number | null>(null);

  const check = useCallback(async () => {
    setStatus("loading");
    try {
      const r = await api<{ pin_set: boolean }>("/auth/status");
      setStatus(r.pin_set ? "locked" : "setup");
    } catch {
      setStatus("error");
    }
  }, []);

  const lock = useCallback(() => {
    setToken(null);
    queryClient.clear();
    setStatus((s) => (s === "unlocked" ? "locked" : s));
  }, []);

  useEffect(() => {
    check();
    onUnauthorized(lock);
  }, [check, lock]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "background") {
        bgAt.current = Date.now();
      } else if (st === "active") {
        if (bgAt.current && Date.now() - bgAt.current > RELOCK_MS) lock();
        bgAt.current = null;
      }
    });
    return () => sub.remove();
  }, [lock]);

  const submitPin = useCallback(async (pin: string) => {
    const path = statusRef.current === "setup" ? "/auth/setup" : "/auth/login";
    const r = await api<{ token: string }>(path, "POST", { pin });
    setToken(r.token);
    setStatus("unlocked");
  }, []);

  return (
    <AuthContext.Provider value={{ status, submitPin, retry: check, lock }}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth outside AuthProvider");
  return ctx;
}
