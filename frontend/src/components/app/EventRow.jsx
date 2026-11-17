import { ArrowLeftRight, Banknote, Pencil, ShoppingCart, Trash2, User, UserMinus, UserPlus } from "lucide-react";

import { WhatsAppIcon } from "@/components/app/Primitives";
import { formatDate, formatDT, formatTime } from "@/lib/format";

const NEUTRAL = { color: "text-[#3A3A3C]", bg: "bg-[#E5E5EA]" };
const WARN = { color: "text-[#C93400]", bg: "bg-[#FFF1E0]" };
const OK = { color: "text-[#248A3D]", bg: "bg-[#E7F8EC]" };
const ERR = { color: "text-[#D70015]", bg: "bg-[#FFEBEA]" };

function describe(e) {
  switch (e.type) {
    case "credit_added":
      return { label: "Crédit ajouté", icon: ShoppingCart, ...WARN, sign: "+" };
    case "advance_added":
      return {
        label: e.details.startsWith("Paiement global") ? "Paiement global" : "Avance enregistrée",
        icon: e.details.startsWith("Paiement global") ? ArrowLeftRight : Banknote,
        ...OK,
        sign: "−",
      };
    case "credit_edited":
      return { label: "Crédit modifié", icon: Pencil, ...NEUTRAL, sign: "" };
    case "credit_deleted":
      return { label: "Crédit supprimé", icon: Trash2, ...ERR, sign: "" };
    case "advance_deleted":
      return { label: "Avance supprimée", icon: Trash2, ...ERR, sign: "" };
    case "reminder_sent":
      return { label: "Rappel WhatsApp envoyé", icon: WhatsAppIcon, ...OK, sign: "" };
    case "client_created":
      return { label: "Client ajouté", icon: UserPlus, ...NEUTRAL, sign: "" };
    case "client_edited":
      return { label: "Client modifié", icon: User, ...NEUTRAL, sign: "" };
    default:
      return { label: "Client supprimé", icon: UserMinus, ...ERR, sign: "" };
  }
}

export function EventRow({ event, showClient = true }) {
  const d = describe(event);
  const Icon = d.icon;
  const hasAmount = event.amount > 0 && !event.type.startsWith("client");
  const sub = [showClient ? event.client_name : null, event.article || null].filter(Boolean).join(" · ");
  const extra = event.type === "advance_added" && event.details === "Paiement global" ? "" : event.details;

  return (
    <div data-testid={`event-row-${event.id}`} className="flex items-center gap-3 py-3">
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${d.bg} ${d.color}`}>
        <Icon className="h-[18px] w-[18px]" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[15px] font-bold text-[#1C1C1E]">{d.label}</span>
        {!!sub && <span className="truncate text-[13px] text-[#3A3A3C]">{sub}</span>}
        {!!extra && <span className="line-clamp-2 text-xs text-[#8E8E93]">{extra}</span>}
      </div>
      <div className="flex max-w-[45%] shrink-0 flex-col items-end gap-0.5">
        {hasAmount && (
          <span data-testid={`event-amount-${event.id}`} className={`wm-display whitespace-nowrap text-base ${d.color}`}>
            {d.sign}
            {formatDT(event.amount)}
          </span>
        )}
        <span className="whitespace-nowrap text-[11px] text-[#8E8E93]">
          {formatDate(event.date)} · {formatTime(event.created_at)}
        </span>
      </div>
    </div>
  );
}
