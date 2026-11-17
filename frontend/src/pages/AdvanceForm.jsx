import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { DateField } from "@/components/app/DateField";
import { Field } from "@/components/app/Field";
import { FormScreen } from "@/components/app/FormScreen";
import { Button, Spinner } from "@/components/app/Primitives";
import { api } from "@/lib/api";
import { formatDate, formatDT, parseAmount, todayISO, toMillimes } from "@/lib/format";
import { useGoBack } from "@/lib/nav";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/lib/toast";

/** Preview: oldest unpaid credits first (API returns newest first). */
function allocate(credits, amountN) {
  let left = toMillimes(amountN);
  const out = [];
  for (const cr of [...credits].reverse()) {
    if (left <= 0) break;
    const r = toMillimes(cr.reste);
    if (r <= 0) continue;
    const part = Math.min(r, left);
    left -= part;
    out.push({ id: cr.id, article: cr.article, date: cr.date, part: part / 1000, resteAfter: (r - part) / 1000 });
  }
  return out;
}

function Allocation({ rows }) {
  return (
    <div data-testid="advance-form-allocation" className="flex flex-col gap-3 rounded-xl bg-white p-4">
      <p className="text-sm font-bold text-[#3A3A3C]">Répartition (crédits les plus anciens d&apos;abord)</p>
      {rows.map((a) => (
        <div key={a.id} data-testid={`advance-form-allocation-${a.id}`} className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold text-[#1C1C1E]">{a.article}</p>
            <p className="text-xs text-[#8E8E93]">
              {formatDate(a.date)} · reste après : {formatDT(a.resteAfter)}
            </p>
          </div>
          <span className="wm-display whitespace-nowrap text-base text-[#248A3D]">−{formatDT(a.part)}</span>
        </div>
      ))}
    </div>
  );
}

export default function AdvanceFormPage() {
  const [params] = useSearchParams();
  const clientId = params.get("clientId");
  const creditId = params.get("creditId");
  const isGlobal = !creditId;
  const goBack = useGoBack(`/clients/${clientId}`);
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const q = useQuery({ queryKey: ["client", clientId], queryFn: () => api(`/clients/${clientId}`) });
  const credit = q.data?.credits.find((c) => c.id === creditId);
  const reste = isGlobal ? (q.data?.reste ?? 0) : (credit?.reste ?? 0);
  const amountN = parseAmount(amount);

  const allocation = useMemo(
    () => (!isGlobal || !q.data || isNaN(amountN) || amountN <= 0 ? [] : allocate(q.data.credits, amountN)),
    [isGlobal, q.data, amountN],
  );

  const save = async (ev) => {
    ev.preventDefault();
    if (isNaN(amountN) || amountN <= 0) {
      setError("Saisissez un montant valide");
      return;
    }
    if (toMillimes(amountN) > toMillimes(reste)) {
      setError(`Le montant dépasse le reste à payer (${formatDT(reste)})`);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = { amount: amountN, date, note: note.trim() };
      if (isGlobal) await api(`/clients/${clientId}/global-payment`, "POST", body);
      else await api(`/credits/${creditId}/advances`, "POST", body);
      await queryClient.invalidateQueries();
      toast(isGlobal ? "Paiement global enregistré" : "Avance enregistrée");
      goBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur");
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormScreen
      testId="advance-form-screen"
      title={isGlobal ? "Paiement global" : "Nouvelle avance"}
      subtitle={q.data ? (isGlobal ? q.data.name : `${q.data.name} · ${credit?.article ?? ""}`) : undefined}
      fallback={`/clients/${clientId}`}
    >
      {q.isLoading ? (
        <Spinner />
      ) : (
        <form onSubmit={save} className="flex flex-col gap-5" noValidate>
          <div className="flex flex-col gap-0.5 rounded-xl bg-[#FFF1E0] p-4">
            <span className="text-sm font-semibold text-[#C93400]">{isGlobal ? "Reste total du client" : "Reste à payer sur ce crédit"}</span>
            <span data-testid="advance-form-reste" className="wm-display text-[28px] text-[#C93400]">
              {formatDT(reste)}
            </span>
          </div>
          <div className="flex flex-col gap-2">
            <Field
              testId="advance-form-amount-input"
              label="Montant reçu *"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setError("");
              }}
              placeholder="0"
              inputMode="decimal"
              autoFocus
              big
              suffix="DT"
              error={error}
            />
            <button
              type="button"
              data-testid="advance-form-pay-all-button"
              onClick={() => {
                setAmount(String(reste).replace(".", ","));
                setError("");
              }}
              className="wm-focus h-10 self-start rounded-full bg-[#E5E5EA] px-4 text-sm font-bold text-[#1C1C1E] transition-colors hover:bg-[#D8D8DE]"
            >
              Tout payer ({formatDT(reste)})
            </button>
          </div>
          <DateField testId="advance-form-date" value={date} onChange={setDate} />
          <Field
            testId="advance-form-note-input"
            label="Note (optionnel)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ex : payé en espèces"
          />
          {isGlobal && allocation.length > 0 && <Allocation rows={allocation} />}
          <Button
            testId="advance-form-save-button"
            type="submit"
            label={isGlobal ? "Enregistrer le paiement" : "Enregistrer l'avance"}
            variant="success"
            loading={busy}
          />
        </form>
      )}
    </FormScreen>
  );
}
