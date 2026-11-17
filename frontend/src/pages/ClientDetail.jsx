import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ChevronLeft, FileText, Pencil, ShoppingCart, Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { ConfirmModal } from "@/components/app/ConfirmModal";
import { CreditCard, CreditsTableHead } from "@/components/app/CreditCard";
import { EventRow } from "@/components/app/EventRow";
import { Button, EmptyState, Spinner, WhatsAppIcon } from "@/components/app/Primitives";
import { ReceiptDialog } from "@/components/app/ReceiptDialog";
import { api } from "@/lib/api";
import { formatDateTime, formatDT } from "@/lib/format";
import { useGoBack } from "@/lib/nav";
import { queryClient, useSettings } from "@/lib/queryClient";
import { openInNewTab, reminderMessage, waUrl } from "@/lib/receipt";
import { useToast } from "@/lib/toast";

function IconButton({ testId, label, onClick, disabled, children, danger }) {
  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`wm-focus flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white transition-colors disabled:opacity-40 ${
        danger ? "text-[#D70015] hover:bg-[#FFEBEA]" : "text-[#1C1C1E] hover:bg-[#E5E5EA]"
      }`}
    >
      {children}
    </button>
  );
}

function Summary({ c }) {
  return (
    <section data-testid="client-summary" className="flex flex-col gap-1 rounded-[20px] bg-[#2C2C2E] p-6 text-white">
      <p className="text-sm font-semibold opacity-75">Reste total</p>
      <p data-testid="client-reste-total" className={`wm-display truncate text-[40px] leading-tight ${c.reste > 0 ? "text-[#FF9500]" : "text-[#34C759]"}`}>
        {formatDT(c.reste)}
      </p>
      <div className="mt-3 flex items-center">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-xs opacity-70">Total achats</span>
          <span data-testid="client-total-achats" className="wm-display truncate text-lg">
            {formatDT(c.total_achats)}
          </span>
        </div>
        <div className="mx-3 h-8 w-px bg-[#3A3A3C]" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-xs opacity-70">Total avancé</span>
          <span data-testid="client-total-avance" className="wm-display truncate text-lg text-[#34C759]">
            {formatDT(c.total_avance)}
          </span>
        </div>
      </div>
      {!!c.note && (
        <p data-testid="client-note" className="mt-3 text-[13px] opacity-70">
          {c.note}
        </p>
      )}
    </section>
  );
}

function Segment({ tab, setTab, count }) {
  return (
    <div role="tablist" className="flex rounded-xl bg-[#E5E5EA] p-1">
      {["credits", "history"].map((t) => (
        <button
          key={t}
          type="button"
          role="tab"
          aria-selected={tab === t}
          data-testid={`client-tab-${t}`}
          onClick={() => setTab(t)}
          className={`wm-focus h-11 flex-1 rounded-[10px] text-sm font-semibold transition-all ${
            tab === t ? "bg-white text-[#1C1C1E] shadow-sm" : "text-[#3A3A3C] hover:text-[#1C1C1E]"
          }`}
        >
          {t === "credits" ? `Crédits (${count})` : "Historique"}
        </button>
      ))}
    </div>
  );
}

function ReminderHint({ c, reminderUrl }) {
  return (
    <>
      {!reminderUrl && (
        <p data-testid="client-reminder-hint" className="px-1 text-[13px] text-[#8E8E93]">
          {c.reste <= 0
            ? "Rien à rappeler : ce client a tout payé."
            : !c.phone
              ? "Ajoutez un numéro de téléphone pour envoyer un rappel WhatsApp."
              : "Numéro de téléphone invalide pour WhatsApp."}
        </p>
      )}
      {!!c.last_reminder_at && (
        <p data-testid="client-last-reminder" className="px-1 text-[13px] text-[#8E8E93]">
          Dernier rappel le {formatDateTime(c.last_reminder_at)}
        </p>
      )}
    </>
  );
}

function CreditsPanel({ c, setPending }) {
  const navigate = useNavigate();
  if (c.credits.length === 0) {
    return <EmptyState testId="client-credits-empty" icon={ShoppingCart} title="Aucun crédit" message="Ajoutez un article acheté à crédit." />;
  }
  return (
    <div data-testid="client-credits-list" className="flex flex-col gap-3 md:gap-0 md:divide-y md:divide-[#E5E5EA] md:overflow-hidden md:rounded-[20px] md:bg-white">
      <CreditsTableHead />
      {c.credits.map((cr) => (
        <CreditCard
          key={cr.id}
          credit={cr}
          onAdvance={() => navigate(`/avance?clientId=${c.id}&creditId=${cr.id}`)}
          onEdit={() => navigate(`/credit?clientId=${c.id}&creditId=${cr.id}`)}
          onDelete={() =>
            setPending({
              kind: "credit",
              id: cr.id,
              title: "Supprimer ce crédit ?",
              message: `« ${cr.article} » (${formatDT(cr.price)}) et ses avances seront supprimés.`,
            })
          }
          onDeleteAdvance={(aid) => {
            const a = cr.advances.find((x) => x.id === aid);
            setPending({
              kind: "advance",
              id: aid,
              title: "Supprimer cette avance ?",
              message: `L'avance de ${formatDT(a?.amount ?? 0)} sur « ${cr.article} » sera annulée.`,
            });
          }}
        />
      ))}
    </div>
  );
}

function HistoryPanel({ ev }) {
  return (
    <div data-testid="client-history-list" className="divide-y divide-[#E5E5EA] rounded-[20px] bg-white px-4">
      {ev.isLoading ? (
        <Spinner />
      ) : (ev.data ?? []).length === 0 ? (
        <p className="py-6 text-center text-sm text-[#8E8E93]">Aucun événement.</p>
      ) : (
        ev.data.map((e) => <EventRow key={e.id} event={e} showClient={false} />)
      )}
    </div>
  );
}

export default function ClientDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const goBack = useGoBack("/clients");
  const toast = useToast();
  const [tab, setTab] = useState("credits");
  const [pending, setPending] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const q = useQuery({ queryKey: ["client", id], queryFn: () => api(`/clients/${id}`) });
  const ev = useQuery({ queryKey: ["client-events", id], queryFn: () => api(`/clients/${id}/events`) });
  const settings = useSettings();
  const c = q.data;
  const reminderUrl = c && settings.data && c.reste > 0 && c.phone ? waUrl(c.phone, reminderMessage(c, settings.data)) : null;

  const openReminder = async () => {
    if (!reminderUrl) return;
    openInNewTab(reminderUrl);
    try {
      await api(`/clients/${id}/reminded`, "POST");
      queryClient.invalidateQueries({ queryKey: ["client", id] });
      queryClient.invalidateQueries({ queryKey: ["client-events", id] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["reminders"] });
    } catch {
      toast("Rappel non enregistré", "error");
    }
  };

  const confirmDelete = async () => {
    if (!pending) return;
    setDeleting(true);
    try {
      const path = { client: `/clients/${pending.id}`, credit: `/credits/${pending.id}`, advance: `/advances/${pending.id}` }[pending.kind];
      await api(path, "DELETE");
      if (pending.kind === "client") {
        queryClient.removeQueries({ queryKey: ["client", id] });
        queryClient.removeQueries({ queryKey: ["client-events", id] });
        queryClient.invalidateQueries();
        toast("Client supprimé");
        navigate("/clients", { replace: true });
        return;
      }
      await queryClient.invalidateQueries();
      toast(pending.kind === "credit" ? "Crédit supprimé" : "Avance supprimée");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erreur", "error");
    } finally {
      setDeleting(false);
      setPending(null);
    }
  };

  return (
    <main data-testid="client-detail-screen" className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 pb-10 pt-4 sm:px-6 lg:px-10 lg:pt-8">
      <header className="flex items-center gap-2">
        <IconButton testId="client-back-button" label="Retour" onClick={goBack}>
          <ChevronLeft className="h-6 w-6" />
        </IconButton>
        <div className="min-w-0 flex-1 px-1">
          <h1 data-testid="client-name" className="truncate text-xl font-extrabold text-[#1C1C1E] lg:text-[28px]">
            {c?.name ?? " "}
          </h1>
          {!!c?.phone && (
            <p data-testid="client-phone" className="truncate text-[13px] text-[#8E8E93] lg:text-sm">
              {c.phone}
            </p>
          )}
        </div>
        <IconButton testId="client-edit-button" label="Modifier le client" disabled={!c} onClick={() => navigate(`/clients/${id}/modifier`)}>
          <Pencil className="h-5 w-5" />
        </IconButton>
        <IconButton
          testId="client-delete-button"
          label="Supprimer le client"
          danger
          disabled={!c}
          onClick={() =>
            setPending({
              kind: "client",
              id: c.id,
              title: "Supprimer ce client ?",
              message: `${c.name} et tous ses crédits et avances seront supprimés définitivement.`,
            })
          }
        >
          <Trash2 className="h-5 w-5" />
        </IconButton>
      </header>

      {q.isLoading ? (
        <Spinner testId="client-loading" />
      ) : q.isError || !c ? (
        <EmptyState
          testId="client-error"
          icon={AlertCircle}
          title="Client introuvable"
          message={q.error?.message}
          action={<Button testId="client-retry-button" label="Réessayer" onClick={() => q.refetch()} />}
        />
      ) : (
        <div className="wm-rise flex flex-col gap-6">
          <div className="grid gap-4 lg:grid-cols-2 lg:items-stretch">
            <Summary c={c} />
            <div className="flex flex-col justify-center gap-3 rounded-[20px] lg:bg-white lg:p-5">
              <div className="flex gap-3">
                <Button
                  testId="client-whatsapp-reminder-button"
                  label="Rappel WhatsApp"
                  icon={WhatsAppIcon}
                  variant="whatsapp"
                  disabled={!reminderUrl}
                  onClick={openReminder}
                  className="flex-1"
                />
                <Button
                  testId="client-receipt-button"
                  label="Reçu"
                  icon={FileText}
                  variant="secondary"
                  disabled={c.credits.length === 0 || !settings.data}
                  onClick={() => setReceiptOpen(true)}
                  className="px-6"
                />
              </div>
              <ReminderHint c={c} reminderUrl={reminderUrl} />
              <div className="flex gap-3">
                <Button
                  testId="client-global-payment-button"
                  label="Paiement global"
                  variant="success"
                  disabled={c.reste <= 0}
                  onClick={() => navigate(`/avance?clientId=${c.id}`)}
                  className="flex-1"
                />
                <Button testId="client-new-credit-button" label="Nouveau crédit" onClick={() => navigate(`/credit?clientId=${c.id}`)} className="flex-1" />
              </div>
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <div className="lg:max-w-md">
              <Segment tab={tab} setTab={setTab} count={c.credits.length} />
            </div>
            {tab === "credits" ? <CreditsPanel c={c} setPending={setPending} /> : <HistoryPanel ev={ev} />}
          </div>
        </div>
      )}

      {c && settings.data && <ReceiptDialog open={receiptOpen} onClose={() => setReceiptOpen(false)} client={c} settings={settings.data} />}
      <ConfirmModal
        open={!!pending}
        title={pending?.title ?? ""}
        message={pending?.message ?? ""}
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPending(null)}
      />
    </main>
  );
}
