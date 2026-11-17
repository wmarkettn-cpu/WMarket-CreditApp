import { AdvanceList, CreditActions, ProgressBar, StatusBadge } from "@/components/app/CreditParts";
import { formatDate, formatDT } from "@/lib/format";

function Amount({ label, value, color = "text-[#1C1C1E]", strong, testId, className = "" }) {
  return (
    <div className={`min-w-0 md:text-right ${className}`}>
      <p className="text-xs text-[#8E8E93] md:hidden">{label}</p>
      <p data-testid={testId} className={`truncate ${strong ? "wm-display text-[17px]" : "wm-display-medium text-[15px]"} ${color}`}>
        {value}
      </p>
    </div>
  );
}

/** One credit: card on phones, table row on desktop (single DOM, unique test ids). */
export function CreditCard({ credit, onAdvance, onEdit, onDelete, onDeleteAdvance }) {
  return (
    <article data-testid={`credit-card-${credit.id}`} className="flex flex-col gap-3 rounded-[20px] bg-white p-4 md:rounded-none md:px-5">
      <div className="grid grid-cols-3 items-start gap-x-2 gap-y-3 md:grid-cols-[minmax(0,2fr)_1fr_1fr_1fr_120px_210px] md:items-center md:gap-4">
        <div className="order-1 col-span-2 min-w-0 md:col-span-1">
          <h3 className="line-clamp-2 text-[17px] font-bold text-[#1C1C1E] md:text-base">{credit.article}</h3>
          <p className="mt-0.5 text-[13px] text-[#8E8E93]">{formatDate(credit.date)}</p>
        </div>
        <div className="order-2 justify-self-end md:order-5 md:justify-self-start">
          <StatusBadge credit={credit} />
        </div>
        <Amount className="order-3 md:order-2" label="Prix" value={formatDT(credit.price)} testId={`credit-price-${credit.id}`} />
        <Amount
          className="order-4 md:order-3"
          label="Avancé"
          value={formatDT(credit.total_avance)}
          color="text-[#248A3D]"
          testId={`credit-avance-${credit.id}`}
        />
        <Amount
          className="order-5 md:order-4"
          label="Reste"
          value={formatDT(credit.reste)}
          color={credit.paid ? "text-[#248A3D]" : "text-[#C93400]"}
          testId={`credit-reste-${credit.id}`}
          strong
        />
        <div className="order-7 col-span-3 md:order-6 md:col-span-1">
          <CreditActions credit={credit} onAdvance={onAdvance} onEdit={onEdit} onDelete={onDelete} />
        </div>
      </div>
      <ProgressBar credit={credit} />
      <AdvanceList credit={credit} onDeleteAdvance={onDeleteAdvance} />
    </article>
  );
}

export function CreditsTableHead() {
  return (
    <div className="hidden grid-cols-[minmax(0,2fr)_1fr_1fr_1fr_120px_210px] gap-4 border-b border-[#E5E5EA] bg-[#FAFAFC] px-5 py-3 text-[11px] font-bold uppercase tracking-wide text-[#8E8E93] md:grid">
      <span>Article</span>
      <span className="text-right">Prix</span>
      <span className="text-right">Avancé</span>
      <span className="text-right">Reste</span>
      <span>Statut</span>
      <span className="text-right">Actions</span>
    </div>
  );
}
