import { AlertCircle, CheckCircle2 } from "lucide-react";
import { createContext, useCallback, useContext, useRef, useState } from "react";

const ToastContext = createContext(() => {});

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const show = useCallback((message, kind = "success") => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ id: Date.now(), message, kind });
    timer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 top-6 z-[100] flex justify-center">
        {toast && (
          <div
            key={toast.id}
            data-testid="toast-message"
            className="wm-toast flex items-center gap-2 rounded-full bg-[#2C2C2E] px-4 py-3 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
          >
            {toast.kind === "success" ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#34C759]" />
            ) : (
              <AlertCircle className="h-5 w-5 shrink-0 text-[#FF3B30]" />
            )}
            <span>{toast.message}</span>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
