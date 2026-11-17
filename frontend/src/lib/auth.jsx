import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

import { api, onUnauthorized, setToken } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";

const RELOCK_MS = 60_000;
const ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"];
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [status, setStatus] = useState("loading");
  const statusRef = useRef("loading");
  statusRef.current = status;
  const hiddenAt = useRef(null);
  const lastActivity = useRef(Date.now());

  const check = useCallback(async () => {
    setStatus("loading");
    try {
      const r = await api("/auth/status");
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

  // Hidden tab for more than 1 min → re-lock (mirrors the mobile background re-lock).
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt.current = Date.now();
        return;
      }
      if (hiddenAt.current && Date.now() - hiddenAt.current > RELOCK_MS) lock();
      hiddenAt.current = null;
      lastActivity.current = Date.now();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [lock]);

  // 1 min without any interaction on a visible tab → re-lock.
  useEffect(() => {
    if (status !== "unlocked") return undefined;
    lastActivity.current = Date.now();
    const bump = () => {
      lastActivity.current = Date.now();
    };
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, bump, { passive: true, capture: true }));
    const timer = setInterval(() => {
      if (!document.hidden && Date.now() - lastActivity.current > RELOCK_MS) lock();
    }, 5000);
    return () => {
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, bump, { capture: true }));
      clearInterval(timer);
    };
  }, [status, lock]);

  const submitPin = useCallback(async (pin) => {
    const path = statusRef.current === "setup" ? "/auth/setup" : "/auth/login";
    const r = await api(path, "POST", { pin });
    setToken(r.token);
    setStatus("unlocked");
  }, []);

  return <AuthContext.Provider value={{ status, submitPin, retry: check, lock }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth outside AuthProvider");
  return ctx;
}
