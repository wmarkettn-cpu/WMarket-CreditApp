import { forwardRef, useId } from "react";

export const Field = forwardRef(function Field({ label, error, hint, big, suffix, multiline, testId, className = "", ...rest }, ref) {
  const id = useId();
  const Tag = multiline ? "textarea" : "input";
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold text-[#3A3A3C]">
        {label}
      </label>
      <div
        className={`flex items-center rounded-xl border-[1.5px] bg-white px-4 transition-colors focus-within:border-[#1C1C1E] focus-within:ring-2 focus-within:ring-[#1C1C1E]/10 ${
          error ? "border-[#FF3B30]" : "border-[#E5E5EA]"
        } ${multiline ? "items-start py-3" : "min-h-[56px]"}`}
      >
        <Tag
          id={id}
          ref={ref}
          data-testid={testId}
          aria-invalid={!!error}
          rows={multiline ? 3 : undefined}
          className={`w-full flex-1 resize-none bg-transparent text-[#1C1C1E] outline-none placeholder:text-[#8E8E93] ${
            big ? "wm-display text-2xl" : "text-base"
          } ${className}`}
          {...rest}
        />
        {suffix && <span className="wm-display ml-2 text-lg text-[#8E8E93]">{suffix}</span>}
      </div>
      {error ? (
        <p data-testid={testId ? `${testId}-error` : undefined} className="text-sm font-semibold text-[#D70015]">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[13px] text-[#8E8E93]">{hint}</p>
      ) : null}
    </div>
  );
});
