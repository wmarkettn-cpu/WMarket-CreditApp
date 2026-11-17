import { X } from "lucide-react";

import { useGoBack } from "@/lib/nav";

/** Form page shell (mobile modal screens): close button, title, subtitle, narrow column. */
export function FormScreen({ title, subtitle, children, testId, fallback = "/" }) {
  const goBack = useGoBack(fallback);
  return (
    <div data-testid={testId} className="wm-rise mx-auto w-full max-w-xl px-4 pb-16 pt-6 sm:px-6 lg:pt-10">
      <div className="mb-6 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 data-testid={`${testId}-title`} className="text-[28px] font-extrabold leading-tight text-[#1C1C1E]">
            {title}
          </h1>
          {!!subtitle && (
            <p data-testid={`${testId}-subtitle`} className="mt-1 truncate text-[15px] text-[#8E8E93]">
              {subtitle}
            </p>
          )}
        </div>
        <button
          type="button"
          data-testid="form-close-button"
          aria-label="Fermer"
          onClick={goBack}
          className="wm-focus flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white transition-colors hover:bg-[#E5E5EA]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="flex flex-col gap-5">{children}</div>
    </div>
  );
}
