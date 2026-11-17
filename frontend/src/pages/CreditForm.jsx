import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { ClientPicker } from "@/components/app/ClientPicker";
import { DateField } from "@/components/app/DateField";
import { Field } from "@/components/app/Field";
import { FormScreen } from "@/components/app/FormScreen";
import { Button } from "@/components/app/Primitives";
import { api } from "@/lib/api";
import { formatDT, parseAmount, todayISO, toMillimes } from "@/lib/format";
import { useGoBack } from "@/lib/nav";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/lib/toast";

export default function CreditFormPage() {
  const [params] = useSearchParams();
  const paramClientId = params.get("clientId") ?? undefined;
  const creditId = params.get("creditId") ?? undefined;
  const navigate = useNavigate();
  const goBack = useGoBack(paramClientId ? `/clients/${paramClientId}` : "/");
  const toast = useToast();
  const editing = !!creditId;
  const [clientId, setClientId] = useState(paramClientId);
  const [article, setArticle] = useState("");
  const [price, setPrice] = useState("");
  const [date, setDate] = useState(todayISO());
  const [advance, setAdvance] = useState("");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const priceRef = useRef(null);

  const client = useQuery({ queryKey: ["client", clientId], queryFn: () => api(`/clients/${clientId}`), enabled: !!clientId });
  const credit = client.data?.credits.find((c) => c.id === creditId);

  useEffect(() => {
    if (credit) {
      setArticle(credit.article);
      setPrice(String(credit.price).replace(".", ","));
      setDate(credit.date);
    }
  }, [credit]);

  const priceN = parseAmount(price);
  const advanceN = advance ? parseAmount(advance) : 0;
  const resteN = !isNaN(priceN) && !isNaN(advanceN) ? priceN - advanceN : NaN;

  const save = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (!clientId) e.client = "Choisissez un client";
    if (!article.trim()) e.article = "L'article est obligatoire";
    if (isNaN(priceN) || priceN <= 0) e.price = "Saisissez un prix valide";
    if (!editing && (isNaN(advanceN) || advanceN < 0)) e.advance = "Montant invalide";
    else if (!editing && !isNaN(priceN) && toMillimes(advanceN) > toMillimes(priceN)) e.advance = "L'avance ne peut pas dépasser le prix";
    if (editing && credit && !isNaN(priceN) && toMillimes(priceN) < toMillimes(credit.total_avance))
      e.price = `Le prix ne peut pas être inférieur au total avancé (${formatDT(credit.total_avance)})`;
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      if (editing) await api(`/credits/${creditId}`, "PUT", { article: article.trim(), price: priceN, date });
      else await api(`/clients/${clientId}/credits`, "POST", { article: article.trim(), price: priceN, date, initial_advance: advanceN });
      await queryClient.invalidateQueries();
      toast(editing ? "Crédit modifié" : "Crédit ajouté");
      if (paramClientId) goBack();
      else navigate(`/clients/${clientId}`, { replace: true });
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : "Erreur" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormScreen
      testId="credit-form-screen"
      title={editing ? "Modifier le crédit" : "Nouveau crédit"}
      subtitle={client.data && paramClientId ? client.data.name : undefined}
      fallback={paramClientId ? `/clients/${paramClientId}` : "/"}
    >
      <form onSubmit={save} className="flex flex-col gap-5" noValidate>
        {!paramClientId && (
          <ClientPicker
            selected={client.data}
            onSelect={(id) => {
              setClientId(id);
              setErrors((x) => ({ ...x, client: undefined }));
            }}
            error={errors.client}
          />
        )}
        <Field
          testId="credit-form-article-input"
          label="Article *"
          value={article}
          onChange={(e) => {
            setArticle(e.target.value);
            setErrors((x) => ({ ...x, article: undefined }));
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              priceRef.current?.focus();
            }
          }}
          placeholder="Ex : Chaussures Nike, parfum…"
          autoFocus={!!paramClientId && !editing}
          error={errors.article}
        />
        <div className={`grid gap-5 ${editing ? "" : "sm:grid-cols-2"}`}>
          <Field
            ref={priceRef}
            testId="credit-form-price-input"
            label="Prix *"
            value={price}
            onChange={(e) => {
              setPrice(e.target.value);
              setErrors((x) => ({ ...x, price: undefined }));
            }}
            placeholder="0"
            inputMode="decimal"
            big
            suffix="DT"
            error={errors.price}
          />
          {!editing && (
            <Field
              testId="credit-form-advance-input"
              label="Avance initiale (optionnel)"
              value={advance}
              onChange={(e) => {
                setAdvance(e.target.value);
                setErrors((x) => ({ ...x, advance: undefined }));
              }}
              placeholder="0"
              inputMode="decimal"
              big
              suffix="DT"
              error={errors.advance}
            />
          )}
        </div>
        <DateField testId="credit-form-date" value={date} onChange={setDate} />

        {!editing && !isNaN(resteN) && priceN > 0 && (
          <div data-testid="credit-form-reste-preview" className="flex items-center justify-between rounded-xl bg-white p-4">
            <span className="text-[15px] font-semibold text-[#3A3A3C]">Reste à payer</span>
            <span data-testid="credit-form-reste-value" className={`wm-display text-[22px] ${resteN > 0 ? "text-[#C93400]" : "text-[#248A3D]"}`}>
              {formatDT(Math.max(0, resteN))}
            </span>
          </div>
        )}
        {!!errors.form && (
          <p data-testid="credit-form-error" className="text-sm font-semibold text-[#D70015]">
            {errors.form}
          </p>
        )}
        <Button testId="credit-form-save-button" type="submit" label={editing ? "Enregistrer" : "Ajouter le crédit"} loading={busy} />
      </form>
    </FormScreen>
  );
}
