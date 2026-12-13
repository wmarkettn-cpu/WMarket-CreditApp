import { ChevronRight, FileSpreadsheet, FileUp, KeyRound, Loader2, Lock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Field } from "@/components/app/Field";
import { Button, SectionTitle, Spinner, WhatsAppIcon } from "@/components/app/Primitives";
import { Sheet } from "@/components/app/Sheet";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { exportExcel } from "@/lib/exportExcel";
import { formatDT } from "@/lib/format";
import { importExcel } from "@/lib/importExcel";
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

function SummaryLine({ label, value, testId }) {
  return (
    <div className="flex items-center justify-between border-b border-[#E5E5EA] py-2 text-[15px] last:border-b-0">
      <span className="text-[#3C3C43]">{label}</span>
      <span data-testid={testId} className="font-bold text-[#1C1C1E]">
        {value}
      </span>
    </div>
  );
}

function ImportDialog({ state, onConfirm, onCancel }) {
  const { file, preview, busy } = state || {};
  const hasErrors = preview && !preview.ok;
  const nothing = preview?.ok && !preview.clients_new && !preview.credits && !preview.clients_updated;
  return (
    <Sheet
      open={!!state}
      onOpenChange={(o) => !o && !busy && onCancel()}
      title="Importer depuis Excel"
      description={file?.name}
      testId="import-dialog"
    >
      {hasErrors ? (
        <div data-testid="import-errors" className="flex flex-col gap-2 rounded-xl bg-[#FFEBEE] p-4 text-sm text-[#D70015]">
          <span className="font-bold">
            {preview.error_count} erreur{preview.error_count > 1 ? "s" : ""} : rien n'a été importé. Corrigez le fichier puis réessayez.
          </span>
          <ul className="list-disc pl-5">
            {preview.errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      ) : (
        preview && (
          <div className="flex flex-col">
            <SummaryLine testId="import-clients-new" label="Nouveaux clients" value={preview.clients_new} />
            {!!preview.clients_updated && <SummaryLine label="Téléphones ajoutés" value={preview.clients_updated} />}
            <SummaryLine testId="import-credits" label="Crédits" value={`${preview.credits} · ${formatDT(preview.total_price)}`} />
            <SummaryLine testId="import-advances" label="Avances" value={`${preview.advances} · ${formatDT(preview.total_avance)}`} />
            {!!preview.skipped && <SummaryLine testId="import-skipped" label="Déjà présents (ignorés)" value={preview.skipped} />}
            {nothing && <p className="pt-3 text-sm text-[#8E8E93]">Rien de nouveau à importer.</p>}
          </div>
        )
      )}
      <div className="mt-2 flex gap-3">
        <Button testId="import-cancel-button" label={hasErrors || nothing ? "Fermer" : "Annuler"} variant="secondary" onClick={onCancel} className="flex-1" />
        {!hasErrors && !nothing && (
          <Button testId="import-confirm-button" label="Importer" onClick={onConfirm} loading={busy} className="flex-1" />
        )}
      </div>
    </Sheet>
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

  const fileInput = useRef(null);
  const [analysing, setAnalysing] = useState(false);
  const [importState, setImportState] = useState(null); // { file, preview, busy }

  const pickFile = async (ev) => {
    const file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file) return;
    setAnalysing(true);
    try {
      const preview = await importExcel(file, { dryRun: true });
      setImportState({ file, preview, busy: false });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Échec de l'import", "error");
    } finally {
      setAnalysing(false);
    }
  };

  const runImport = async () => {
    setImportState((s) => ({ ...s, busy: true }));
    try {
      const res = await importExcel(importState.file, { dryRun: false });
      await queryClient.invalidateQueries();
      setImportState(null);
      toast(`Import terminé : ${res.credits} crédit${res.credits > 1 ? "s" : ""}, ${res.clients_new} nouveau${res.clients_new > 1 ? "x" : ""} client${res.clients_new > 1 ? "s" : ""}`);
    } catch (e) {
      setImportState((s) => ({ ...s, busy: false }));
      toast(e instanceof Error ? e.message : "Échec de l'import", "error");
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
              <ToolRow
                testId="settings-import-button"
                icon={FileUp}
                label={analysing ? "Analyse du fichier…" : "Importer depuis Excel"}
                hint="Même format que l'export (.xlsx)"
                onClick={() => fileInput.current?.click()}
                disabled={analysing}
              />
              <input
                ref={fileInput}
                data-testid="settings-import-input"
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="hidden"
                onChange={pickFile}
              />
              <ToolRow testId="settings-lock-button" icon={Lock} label="Verrouiller maintenant" hint="Retour à l'écran du code PIN" onClick={lock} />
            </div>
          </section>
        </div>
      )}
      <ImportDialog state={importState} onConfirm={runImport} onCancel={() => setImportState(null)} />
    </main>
  );
}
