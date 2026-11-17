import { ChevronRight, Copy, FileText, Loader2, Share2 } from "lucide-react";
import { useState } from "react";

import { WhatsAppIcon } from "@/components/app/Primitives";
import { Sheet } from "@/components/app/Sheet";
import { openInNewTab, printHtml, receiptHtml, receiptText, waUrl } from "@/lib/receipt";
import { useToast } from "@/lib/toast";

export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
}

function Option({ testId, icon: Icon, label, hint, onClick, loading, disabled, iconClass }) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      disabled={disabled || loading}
      className="wm-focus flex min-h-[68px] items-center gap-3 rounded-xl bg-[#F2F2F7] p-3 text-left transition-colors hover:bg-[#E5E5EA] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-[#F2F2F7]"
    >
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconClass}`}>
        {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Icon className="h-[22px] w-[22px]" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold text-[#1C1C1E]">{loading ? "Génération du reçu…" : label}</span>
        <span className="block truncate text-[13px] text-[#8E8E93]">{hint}</span>
      </span>
      <ChevronRight className="h-5 w-5 text-[#8E8E93]" />
    </button>
  );
}

function SmallOption({ testId, icon: Icon, label, onClick }) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className="wm-focus flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#F2F2F7] text-sm font-bold text-[#1C1C1E] transition-colors hover:bg-[#E5E5EA]"
    >
      <Icon className="h-5 w-5" />
      {label}
    </button>
  );
}

export function ReceiptDialog({ open, onClose, client, settings }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const textUrl = client.phone ? waUrl(client.phone, receiptText(client, settings)) : null;

  const printPdf = async () => {
    setBusy(true);
    try {
      await printHtml(receiptHtml(client, settings));
      onClose();
    } catch {
      toast("Impossible de générer le reçu", "error");
    } finally {
      setBusy(false);
    }
  };

  const shareText = () => {
    if (!textUrl) return;
    openInNewTab(textUrl);
    onClose();
  };

  const copyText = async () => {
    await copyToClipboard(receiptText(client, settings));
    onClose();
    toast("Reçu copié dans le presse-papiers");
  };

  const shareNative = async () => {
    const message = receiptText(client, settings);
    try {
      if (navigator.share) await navigator.share({ text: message });
      else {
        await copyToClipboard(message);
        toast("Partage indisponible : reçu copié");
      }
      onClose();
    } catch {
      // user dismissed the share sheet
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={`Reçu de ${client.name}`}
      description="Articles, avances, totaux et ligne de paiement D17."
      testId="receipt-sheet"
    >
      <Option
        testId="receipt-share-pdf-button"
        icon={FileText}
        label="Imprimer / enregistrer le PDF"
        hint="Choisissez « Enregistrer au format PDF » dans la fenêtre d'impression"
        onClick={printPdf}
        loading={busy}
        iconClass="bg-[#1C1C1E] text-white"
      />
      <Option
        testId="receipt-share-text-button"
        icon={WhatsAppIcon}
        label="Envoyer en texte sur WhatsApp"
        hint={textUrl ? `Au ${client.phone}` : "Numéro de téléphone manquant ou invalide"}
        onClick={shareText}
        disabled={!textUrl}
        iconClass="bg-[#1FA855] text-white"
      />
      <div className="flex gap-3">
        <SmallOption testId="receipt-copy-text-button" icon={Copy} label="Copier le texte" onClick={copyText} />
        <SmallOption testId="receipt-share-native-button" icon={Share2} label="Partager le texte" onClick={shareNative} />
      </div>
    </Sheet>
  );
}
