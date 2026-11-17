import { useCallback } from "react";
import { useNavigate } from "react-router-dom";

/** Goes back in history when possible, otherwise to a fallback route (direct page load). */
export function useGoBack(fallback = "/") {
  const navigate = useNavigate();
  return useCallback(() => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate(fallback, { replace: true });
  }, [navigate, fallback]);
}
