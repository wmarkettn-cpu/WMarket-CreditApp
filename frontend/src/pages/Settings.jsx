import { ChevronRight, FileSpreadsheet, KeyRound, Loader2, Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Field } from "@/components/app/Field";
import { Button, SectionTitle, Spinner, WhatsAppIcon } from "@/components/app/Primitives";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { exportExcel } from "@/lib/exportExcel";
import { queryClient, useSettings } from "@/lib/queryClient";
import { useToast } from "@/lib/toast";

function ToolRow({ testId, icon: Icon, label, hint, onClick, disabled }) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      disabled={disabled}
      className="wm-focus flex min-h-[64px] w-full items-center gap-3 border-b border-[#E5E5EA] px-4 text-left transition-colors last:border-b-0 hover:bg-[#FAFAFC] disabled:opacity-60"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E5E5EA] text-[#1C1C1E]">
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold text-[#1C1C1E]">{label}</span>
        <span className="block text-xs text-[#8E8E93]">{hint}</span>
      </span>
      {disabled ? <Loader2 className="h-5 w-5 animate-spin text-[#8E8E93]" /> : <ChevronRight className="h-5 w-5 text-[#8E8E93]" />}
    </button>
  );
}

function ShopForm({ data }) {
  const toast = useToast();
  const [shop, setShop] = useState("");
  const [d17, setD17] = useState("");
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setShop(data.shop_name);
    setD17(data.d17_number);
  }, [data]);

  const digits = d17.replace(/\s/g, "");

  const save = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (!shop.trim()) e.shop = "Le nom de la boutique est obligatoire";
    if (digits && !/^\d{8}$/.test(digits)) e.d17 = "Le numéro D17 doit contenir 8 chiffres";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const res = await api("/settings", "PUT", { shop_name: shop.trim(), d17_number: digits });
      queryClient.setQueryData(["settings"], res);
      toast("Paramètres enregistrés");
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : "Erreur" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="flex flex-col gap-5" noValidate>
      <Field
        testId="settings-shop-name-input"
        label="Nom de la boutique *"
        value={shop}
        onChange={(e) => {
          setShop(e.target.value);
          setErrors((x) => ({ ...x, shop: undefined }));
        }}
        placeholder="WMarket"
        error={errors.shop}
      />
      <Field
        testId="settings-d17-input"
        label="Numéro D17"
        value={d17}
        onChange={(e) => {
          setD17(e.target.value);
          setErrors((x) => ({ ...x, d17: undefined }));
        }}
        placeholder="29845999"
        inputMode="numeric"
        maxLength={10}
        hint="Affiché aux clients pour payer par D17 (laisser vide pour masquer)"
        error={errors.d17}
      />
      <div className="flex flex-col gap-1 rounded-xl bg-[#FFF1E0] p-4">
        <span className="text-xs font-semibold text-[#C93400] opacity-80">Aperçu de la ligne de paiement</span>
        <span data-testid="settings-payment-preview" className="text-[15px] font-bold text-[#C93400]">
          {digits ? `Vous pouvez payer par D17 au numéro ${digits}` : "Aucune ligne de paiement D17"}
        </span>
      </div>
      {!!errors.form && (
        <p data-testid="settings-error" className="text-sm font-semibold text-[#D70015]">
          {errors.form}
        </p>
      )}
      <Button testId="settings-save-button" type="submit" label="Enregistrer" loading={busy} />
    </form>
  );
}

export default function SettingsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { lock } = useAuth();
  const q = useSettings();
  const [exporting, setExporting] = useState(false);

  const runExport = async () => {
    setExporting(true);
    try {
      await exportExcel();
      toast("Fichier Excel téléchargé");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Échec de l'export", "error");
    } finally {
      setExporting(false);
    }
  };

  return (
    <main data-testid="settings-screen" className="mx-auto w-full max-w-5xl px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pt-10">
      <header className="mb-6 px-1">
        <h1 className="text-[32px] font-extrabold text-[#1C1C1E]">Paramètres</h1>
        <p className="text-sm text-[#8E8E93]">Utilisés dans les rappels et les reçus</p>
      </header>
      {q.isLoading ? (
        <Spinner testId="settings-loading" />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-start">
          <section className="rounded-[20px] bg-white p-5 lg:p-6">{q.data && <ShopForm data={q.data} />}</section>
          <section className="flex flex-col gap-2">
            <SectionTitle>Outils</SectionTitle>
            <div className="overflow-hidden rounded-[20px] bg-white">
              <ToolRow testId="settings-reminders-button" icon={WhatsAppIcon} label="Rappels groupés" hint="Relancer les crédits de plus de 30 jours" onClick={() => navigate("/rappels")} />
              <ToolRow testId="settings-change-pin-button" icon={KeyRound} label="Changer le code PIN" hint="PIN actuel puis nouveau PIN" onClick={() => navigate("/parametres/code-pin")} />
              <ToolRow
                testId="settings-export-button"
                icon={FileSpreadsheet}
                label={exporting ? "Export en cours…" : "Exporter en Excel"}
                hint="Crédits, avances et clients (.xlsx)"
                onClick={runExport}
                disabled={exporting}
              />
              <ToolRow testId="settings-lock-button" icon={Lock} label="Verrouiller maintenant" hint="Retour à l'écran du code PIN" onClick={lock} />
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
