import { useQuery } from "@tanstack/react-query";
import { Check, CheckCircle2, CheckCheck, CloudOff } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button, EmptyState, SectionTitle, Spinner, WhatsAppIcon } from "@/components/app/Primitives";
import { api } from "@/lib/api";
import { formatDate, formatDT, todayISO } from "@/lib/format";
import { queryClient, useSettings } from "@/lib/queryClient";
import { openInNewTab, reminderMessage, waUrl } from "@/lib/receipt";
import { useToast } from "@/lib/toast";

function Row({ item, sentAt, current, onSend, canSend, noPhone }) {
  const last = sentAt ?? item.last_reminder_at;
  return (
    <div
      data-testid={`reminder-row-${item.id}`}
      className={`flex min-h-[68px] items-center gap-3 border-b border-[#E5E5EA] px-4 py-3 last:border-b-0 transition-colors ${current ? "bg-[#E7F8EC]" : ""}`}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold text-[#1C1C1E]">{item.name}</p>
        <p className="text-xs text-[#8E8E93]">
          {noPhone ? "Pas de numéro valide" : item.phone} · depuis {item.age_days} j
        </p>
        {!!last && (
          <p data-testid={`reminder-last-${item.id}`} className="text-xs font-semibold text-[#3A3A3C]">
            Dernier rappel le {formatDate(last.slice(0, 10))}
          </p>
        )}
      </div>
      <div className="flex flex-col items-end gap-1">
        <span data-testid={`reminder-reste-${item.id}`} className="wm-display whitespace-nowrap text-base text-[#C93400]">
          {formatDT(item.reste)}
        </span>
        {sentAt ? (
          <span data-testid={`reminder-sent-${item.id}`} className="inline-flex items-center gap-0.5 rounded-full bg-[#E7F8EC] px-2 py-0.5 text-[11px] font-bold text-[#248A3D]">
            <Check className="h-3 w-3" />
            Envoyé
          </span>
        ) : (
          !noPhone && (
            <button
              type="button"
              data-testid={`reminder-send-${item.id}`}
              aria-label={`Envoyer le rappel à ${item.name}`}
              onClick={onSend}
              disabled={!canSend}
              className="wm-focus flex h-9 w-9 items-center justify-center rounded-full bg-[#F2F2F7] text-[#1FA855] transition-colors hover:bg-[#E7F8EC] disabled:opacity-40"
            >
              <WhatsAppIcon className="h-[18px] w-[18px]" />
            </button>
          )
        )}
      </div>
    </div>
  );
}

function Section({ title, children, testId }) {
  return (
    <section data-testid={testId} className="flex flex-col gap-2">
      <SectionTitle>{title}</SectionTitle>
      <div className="overflow-hidden rounded-[20px] bg-white">{children}</div>
    </section>
  );
}

function FlowCard({ due, step, setStep, sendStep, sentCount, lastName, waiting, ready, loading }) {
  const nextItem = step !== null && step < due.length ? due[step] : null;
  return (
    <section data-testid="reminders-flow-card" className="flex flex-col gap-3 rounded-[20px] bg-white p-5">
      {step === null ? (
        <>
          <p className="text-[17px] font-extrabold text-[#1C1C1E]">
            {due.length} client{due.length > 1 ? "s" : ""} à relancer sur WhatsApp
          </p>
          <p className="text-sm leading-5 text-[#8E8E93]">
            WhatsApp s&apos;ouvre dans un nouvel onglet pour chaque client : envoyez le message puis revenez ici et cliquez sur « Suivant ».
          </p>
          <Button testId="reminders-start-button" label="Commencer les rappels" icon={WhatsAppIcon} variant="whatsapp" onClick={() => sendStep(0)} disabled={!ready} loading={loading} />
        </>
      ) : nextItem ? (
        <>
          <p data-testid="reminders-progress" className="text-xs font-bold uppercase tracking-wide text-[#248A3D]">
            {sentCount} / {due.length} envoyé{sentCount > 1 ? "s" : ""}
          </p>
          {!!lastName && (
            <p data-testid="reminders-last-sent" className="text-sm leading-5 text-[#8E8E93]">
              {waiting ? "WhatsApp ouvert pour" : "Envoyé à"} {lastName}
              {waiting ? " — revenez ici après l'envoi" : " ✓"}
            </p>
          )}
          <p data-testid="reminders-next-name" className="truncate text-[17px] font-extrabold text-[#1C1C1E]">
            Prochain client : {nextItem.name}
          </p>
          <p className="text-sm text-[#8E8E93]">
            Reste {formatDT(nextItem.reste)} · depuis {nextItem.age_days} jours
          </p>
          <div className="flex gap-3">
            <Button testId="reminders-skip-button" label="Passer" variant="secondary" onClick={() => setStep(step + 1)} className="px-6" />
            <Button testId="reminders-next-button" label="Suivant" icon={WhatsAppIcon} variant="whatsapp" onClick={() => sendStep(step)} className="flex-1" />
          </div>
        </>
      ) : (
        <div data-testid="reminders-done" className="flex flex-col items-center gap-3 py-2">
          <CheckCircle2 className="h-9 w-9 text-[#34C759]" />
          <p className="text-[17px] font-extrabold text-[#1C1C1E]">
            Terminé · {sentCount} rappel{sentCount > 1 ? "s" : ""} envoyé{sentCount > 1 ? "s" : ""}
          </p>
          <Button testId="reminders-restart-button" label="Recommencer" variant="secondary" onClick={() => setStep(0)} />
        </div>
      )}
    </section>
  );
}

export default function RemindersPage() {
  const toast = useToast();
  const settings = useSettings();
  const q = useQuery({ queryKey: ["reminders"], queryFn: () => api(`/reminders?today=${todayISO()}`) });
  const due = useMemo(() => q.data?.due ?? [], [q.data]);
  // Prefetch details so WhatsApp opens synchronously on click (no popup blocking).
  const details = useQuery({
    queryKey: ["reminder-details", due.map((d) => d.id).join(",")],
    queryFn: async () => {
      const list = await Promise.all(due.map((d) => api(`/clients/${d.id}`)));
      return Object.fromEntries(list.map((c) => [c.id, c]));
    },
    enabled: due.length > 0,
  });
  const [step, setStep] = useState(null);
  const [sent, setSent] = useState({});
  const [waiting, setWaiting] = useState(false);
  const [lastName, setLastName] = useState("");

  useEffect(() => {
    const onVisibility = () => !document.hidden && setWaiting(false);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const ready = !!settings.data && !!details.data;

  const send = (item) => {
    const detail = details.data?.[item.id];
    const url = detail && settings.data ? waUrl(item.phone, reminderMessage(detail, settings.data)) : null;
    if (!url) {
      toast("Impossible de préparer le message", "error");
      return false;
    }
    openInNewTab(url);
    setSent((s) => ({ ...s, [item.id]: new Date().toISOString() }));
    setLastName(item.name);
    setWaiting(true);
    api(`/clients/${item.id}/reminded`, "POST")
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ["client", item.id] });
        queryClient.invalidateQueries({ queryKey: ["client-events", item.id] });
        queryClient.invalidateQueries({ queryKey: ["events"] });
        queryClient.invalidateQueries({ queryKey: ["dashboard"] });
        queryClient.invalidateQueries({ queryKey: ["clients"] });
      })
      .catch(() => toast("Rappel non enregistré", "error"));
    return true;
  };

  const sendStep = (i) => {
    if (send(due[i])) setStep(i + 1);
  };

  const noPhone = q.data?.no_phone ?? [];

  return (
    <main data-testid="reminders-screen" className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pt-10">
      <header className="px-1">
        <h1 className="text-[32px] font-extrabold text-[#1C1C1E]">Rappels groupés</h1>
        <p className="text-sm text-[#8E8E93]">Crédits impayés depuis plus de {q.data?.min_days ?? 30} jours</p>
      </header>
      {q.isLoading ? (
        <Spinner testId="reminders-loading" />
      ) : q.isError ? (
        <EmptyState
          testId="reminders-error"
          icon={CloudOff}
          title="Erreur de chargement"
          message={q.error.message}
          action={<Button testId="reminders-retry-button" label="Réessayer" onClick={() => q.refetch()} />}
        />
      ) : due.length === 0 && noPhone.length === 0 ? (
        <EmptyState testId="reminders-empty" icon={CheckCheck} title="Aucun client à relancer" message="Aucun crédit impayé de plus de 30 jours." />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-start">
          {due.length > 0 && (
            <div className="lg:sticky lg:top-8">
              <FlowCard
                due={due}
                step={step}
                setStep={setStep}
                sendStep={sendStep}
                sentCount={Object.keys(sent).length}
                lastName={lastName}
                waiting={waiting}
                ready={ready}
                loading={!ready && details.isLoading}
              />
            </div>
          )}
          <div className={`flex flex-col gap-5 ${due.length === 0 ? "lg:col-span-2" : ""}`}>
            {due.length > 0 && (
              <Section title={`À relancer (${due.length})`} testId="reminders-due-section">
                {due.map((d, i) => (
                  <Row key={d.id} item={d} sentAt={sent[d.id]} current={step === i} onSend={() => send(d)} canSend={ready} />
                ))}
              </Section>
            )}
            {noPhone.length > 0 && (
              <Section title={`Sans téléphone (${noPhone.length})`} testId="reminders-no-phone-section">
                {noPhone.map((d) => (
                  <Row key={d.id} item={d} noPhone />
                ))}
              </Section>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
