import { ChevronLeft, ChevronRight } from "lucide-react";

import { formatDate, formatDayLabel, shiftISO, todayISO } from "@/lib/format";

export function DateField({ label = "Date", value, onChange, testId }) {
  const isToday = value === todayISO();
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold text-[#3A3A3C]">{label}</span>
      <div data-testid={testId} className="flex min-h-[56px] items-center rounded-xl border-[1.5px] border-[#E5E5EA] bg-white">
        <button
          type="button"
          data-testid={`${testId}-prev`}
          aria-label="Jour précédent"
          onClick={() => onChange(shiftISO(value, -1))}
          className="wm-focus flex h-14 w-14 items-center justify-center rounded-l-xl transition-colors hover:bg-[#F2F2F7]"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="flex flex-1 flex-col items-center">
          <span className="text-[15px] font-bold capitalize text-[#1C1C1E]">{formatDayLabel(value)}</span>
          <span data-testid={`${testId}-value`} className="wm-display text-[13px] text-[#8E8E93]">
            {formatDate(value)}
          </span>
        </div>
        <input
          type="date"
          data-testid={`${testId}-picker`}
          aria-label="Choisir une date"
          value={value}
          max={todayISO()}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="wm-focus mr-1 w-9 cursor-pointer rounded-md bg-transparent text-transparent [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-60"
        />
        <button
          type="button"
          data-testid={`${testId}-next`}
          aria-label="Jour suivant"
          disabled={isToday}
          onClick={() => onChange(shiftISO(value, 1))}
          className="wm-focus flex h-14 w-14 items-center justify-center rounded-r-xl transition-colors hover:bg-[#F2F2F7] disabled:opacity-25 disabled:hover:bg-transparent"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
      {!isToday && (
        <button
          type="button"
          data-testid={`${testId}-today`}
          onClick={() => onChange(todayISO())}
          className="wm-focus self-start rounded text-[13px] font-semibold text-[#3A3A3C] underline"
        >
          Revenir à aujourd&apos;hui
        </button>
      )}
    </div>
  );
}
