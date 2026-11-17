import { ArrowDownCircle, CheckCircle2, Clock, Pencil, Plus, Trash2, X } from "lucide-react";

import { formatDate, formatDT } from "@/lib/format";

export function StatusBadge({ credit }) {
  return (
    <span
      data-testid={`credit-status-${credit.id}`}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-xs font-bold ${
        credit.paid ? "bg-[#E7F8EC] text-[#248A3D]" : "bg-[#FFF1E0] text-[#C93400]"
      }`}
    >
      {credit.paid ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
      {credit.paid ? "Payé" : "Non payé"}
    </span>
  );
}

export function ProgressBar({ credit }) {
  const pct = credit.price > 0 ? Math.min(1, credit.total_avance / credit.price) : 0;
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-[#E5E5EA]">
      <div className="h-1.5 rounded-full bg-[#34C759] transition-[width] duration-500" style={{ width: `${pct * 100}%` }} />
    </div>
  );
}

export function AdvanceList({ credit, onDeleteAdvance }) {
  if (credit.advances.length === 0) return null;
  return (
    <ul className="flex flex-col gap-1 border-t border-[#E5E5EA] pt-1">
      {credit.advances.map((a) => (
        <li key={a.id} data-testid={`advance-row-${a.id}`} className="flex min-h-[32px] items-center gap-2">
          <ArrowDownCircle className="h-4 w-4 shrink-0 text-[#248A3D]" />
          <span className="wm-display-medium text-[13px] text-[#3A3A3C]">{formatDate(a.date)}</span>
          <span className="min-w-0 flex-1 truncate text-xs text-[#8E8E93]">{a.note}</span>
          <span className="wm-display whitespace-nowrap text-sm text-[#248A3D]">{formatDT(a.amount)}</span>
          <button
            type="button"
            data-testid={`advance-delete-${a.id}`}
            aria-label="Supprimer l'avance"
            onClick={() => onDeleteAdvance(a.id)}
            className="wm-focus flex h-7 w-7 items-center justify-center rounded-md text-[#8E8E93] transition-colors hover:bg-[#FFEBEA] hover:text-[#D70015]"
          >
            <X className="h-4 w-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function CreditActions({ credit, onAdvance, onEdit, onDelete }) {
  return (
    <div className="flex items-center gap-2 md:justify-end">
      {!credit.paid && (
        <button
          type="button"
          data-testid={`credit-add-advance-${credit.id}`}
          onClick={onAdvance}
          className="wm-focus inline-flex h-11 shrink-0 items-center gap-1 rounded-xl bg-[#248A3D] px-4 text-[15px] font-bold text-white transition-colors hover:bg-[#1f7a35] md:px-3"
        >
          <Plus className="h-[18px] w-[18px]" />
          Avance
        </button>
      )}
      <div className="flex-1 md:hidden" />
      <button
        type="button"
        data-testid={`credit-edit-${credit.id}`}
        aria-label="Modifier le crédit"
        onClick={onEdit}
        className="wm-focus flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F2F2F7] text-[#3A3A3C] transition-colors hover:bg-[#E5E5EA]"
      >
        <Pencil className="h-[18px] w-[18px]" />
      </button>
      <button
        type="button"
        data-testid={`credit-delete-${credit.id}`}
        aria-label="Supprimer le crédit"
        onClick={onDelete}
        className="wm-focus flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F2F2F7] text-[#D70015] transition-colors hover:bg-[#FFEBEA]"
      >
        <Trash2 className="h-[18px] w-[18px]" />
      </button>
    </div>
  );
}
