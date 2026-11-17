import { Loader2 } from "lucide-react";

const VARIANTS = {
  primary: "bg-[#1C1C1E] text-white hover:bg-[#3A3A3C]",
  success: "bg-[#248A3D] text-white hover:bg-[#1f7a35]",
  secondary: "bg-[#E5E5EA] text-[#1C1C1E] hover:bg-[#D8D8DE]",
  danger: "bg-[#FF3B30] text-white hover:bg-[#e6342a]",
  whatsapp: "bg-[#1FA855] text-white hover:bg-[#1a9249]",
};

export function Button({ label, onClick, variant = "primary", icon: Icon, loading, disabled, className = "", testId, type = "button" }) {
  const inactive = disabled || loading;
  return (
    <button
      type={type}
      data-testid={testId}
      onClick={onClick}
      disabled={inactive}
      className={`wm-focus inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl px-4 text-base font-bold transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed ${
        disabled ? "opacity-40" : ""
      } ${VARIANTS[variant]} ${className}`}
    >
      {loading ? (
        <Loader2 className="h-5 w-5 animate-spin" />
      ) : (
        <>
          {Icon && <Icon className="h-5 w-5 shrink-0" />}
          <span className="truncate">{label}</span>
        </>
      )}
    </button>
  );
}

export function Spinner({ className = "", testId }) {
  return (
    <div data-testid={testId} className={`flex justify-center py-8 ${className}`}>
      <Loader2 className="h-7 w-7 animate-spin text-[#1C1C1E]" />
    </div>
  );
}

export function WhatsAppIcon({ className = "h-5 w-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.05-.17-.3-.02-.46.13-.6.13-.13.3-.35.44-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.75-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.31l-.34-.2-3.57.93.95-3.48-.22-.36a9.43 9.43 0 0 1-1.45-5.03c0-5.2 4.24-9.44 9.45-9.44 2.52 0 4.89.99 6.67 2.77a9.38 9.38 0 0 1 2.76 6.68c0 5.21-4.24 9.44-9.44 9.44m8.04-17.48A11.3 11.3 0 0 0 12.05.7C5.78.7.68 5.8.68 12.06c0 2 .52 3.96 1.52 5.68L.58 23.7l6.1-1.6a11.33 11.33 0 0 0 5.37 1.37h.01c6.26 0 11.36-5.1 11.37-11.37a11.3 11.3 0 0 0-3.33-8.04" />
    </svg>
  );
}

export function EmptyState({ icon: Icon, title, message, action, testId }) {
  return (
    <div data-testid={testId} className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="mb-2 flex h-20 w-20 items-center justify-center rounded-full bg-[#E5E5EA]">
        <Icon className="h-8 w-8 text-[#3A3A3C]" />
      </div>
      <p className="text-lg font-bold text-[#1C1C1E]">{title}</p>
      {!!message && <p className="max-w-sm text-sm leading-5 text-[#8E8E93]">{message}</p>}
      {action}
    </div>
  );
}

export function SectionTitle({ children, className = "" }) {
  return <h2 className={`text-[13px] font-bold uppercase tracking-wide text-[#3A3A3C] ${className}`}>{children}</h2>;
}
