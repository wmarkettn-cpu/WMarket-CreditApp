import { format } from "date-fns";

import { formatDate, formatDT } from "@/lib/format";

/** Digits for wa.me: 8-digit Tunisian numbers get the 216 prefix. Null when unusable. */
export function waNumber(phone) {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 8) return `216${d}`;
  if (d.length >= 10) return d;
  return null;
}

export function waUrl(phone, text) {
  const n = waNumber(phone);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null;
}

/** Opens a URL in a new tab synchronously (inside the click handler, so popups are not blocked). */
export function openInNewTab(url) {
  window.open(url, "_blank", "noopener,noreferrer");
}

function paymentLine(s, reste) {
  return s.d17_number && reste > 0 ? `Vous pouvez payer par D17 au numéro ${s.d17_number} (montant : ${formatDT(reste)}).` : null;
}

export function reminderMessage(c, s) {
  const unpaid = [...c.credits].reverse().filter((cr) => cr.reste > 0);
  return [
    `Bonjour ${c.name},`,
    `Petit rappel de la part de ${s.shop_name} : il vous reste à payer *${formatDT(c.reste)}*.`,
    "",
    "Articles non payés :",
    ...unpaid.map((cr) => `• ${cr.article} (${formatDate(cr.date)}) : reste ${formatDT(cr.reste)}`),
    "",
    paymentLine(s, c.reste),
    "Merci pour votre confiance !",
  ]
    .filter((l) => l !== null)
    .join("\n");
}

function sortedAdvances(credits) {
  return credits
    .flatMap((cr) => cr.advances.map((a) => ({ ...a, article: cr.article })))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function receiptText(c, s) {
  const credits = [...c.credits].reverse();
  const advances = sortedAdvances(credits);
  return [
    `*${s.shop_name} — Reçu de crédit*`,
    `Client : ${c.name}`,
    `Date : ${format(new Date(), "dd/MM/yyyy")}`,
    "",
    "*Articles*",
    ...credits.map(
      (cr) => `• ${cr.article} (${formatDate(cr.date)}) — prix ${formatDT(cr.price)} · avancé ${formatDT(cr.total_avance)} · reste ${formatDT(cr.reste)}`,
    ),
    ...(advances.length ? ["", "*Avances*", ...advances.map((a) => `• ${formatDate(a.date)} : ${formatDT(a.amount)} (${a.article})`)] : []),
    "",
    `Total achats : ${formatDT(c.total_achats)}`,
    `Total avancé : ${formatDT(c.total_avance)}`,
    `*Reste total : ${formatDT(c.reste)}*`,
    paymentLine(s, c.reste) ?? "",
  ].join("\n");
}

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function receiptHtml(c, s) {
  const credits = [...c.credits].reverse();
  const advances = sortedAdvances(credits);
  const pay = paymentLine(s, c.reste);
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Reçu ${esc(c.name)} — ${esc(s.shop_name)}</title>
<style>
  @page{size:A4;margin:16mm}
  body{font-family:-apple-system,Helvetica,Arial,sans-serif;color:#1C1C1E;margin:32px;font-size:13px}
  .head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #1C1C1E;padding-bottom:12px}
  h1{margin:0;font-size:26px} .muted{color:#8E8E93} h2{font-size:15px;margin:24px 0 8px}
  table{width:100%;border-collapse:collapse} th{text-align:left;font-size:11px;text-transform:uppercase;color:#8E8E93;border-bottom:1px solid #E5E5EA;padding:8px 6px}
  td{padding:8px 6px;border-bottom:1px solid #F2F2F7} .r{text-align:right;white-space:nowrap}
  .ok{color:#248A3D;font-weight:700} .due{color:#C93400;font-weight:700}
  .totals{margin-top:20px;margin-left:auto;width:60%} .totals td{border:none;padding:4px 6px}
  .grand td{font-size:18px;font-weight:800;border-top:2px solid #1C1C1E;padding-top:10px}
  .pay{margin-top:24px;padding:14px;border-radius:10px;background:#FFF1E0;color:#C93400;font-weight:700;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .foot{margin-top:32px;text-align:center;color:#8E8E93;font-size:11px}
</style></head><body>
<div class="head"><div><h1>${esc(s.shop_name)}</h1><div class="muted">Reçu de crédit</div></div>
<div style="text-align:right"><div><b>${esc(c.name)}</b></div>${c.phone ? `<div class="muted">${esc(c.phone)}</div>` : ""}<div class="muted">Date : ${format(new Date(), "dd/MM/yyyy")}</div></div></div>
<h2>Articles</h2>
<table><tr><th>Article</th><th>Date</th><th class="r">Prix</th><th class="r">Avancé</th><th class="r">Reste</th></tr>
${credits
  .map(
    (cr) =>
      `<tr><td>${esc(cr.article)}</td><td>${formatDate(cr.date)}</td><td class="r">${formatDT(cr.price)}</td><td class="r">${formatDT(cr.total_avance)}</td><td class="r ${cr.reste > 0 ? "due" : "ok"}">${cr.reste > 0 ? formatDT(cr.reste) : "Payé"}</td></tr>`,
  )
  .join("")}
</table>
${
  advances.length
    ? `<h2>Avances</h2><table><tr><th>Date</th><th>Article</th><th>Note</th><th class="r">Montant</th></tr>${advances
        .map((a) => `<tr><td>${formatDate(a.date)}</td><td>${esc(a.article)}</td><td class="muted">${esc(a.note)}</td><td class="r ok">${formatDT(a.amount)}</td></tr>`)
        .join("")}</table>`
    : ""
}
<table class="totals">
<tr><td>Total achats</td><td class="r">${formatDT(c.total_achats)}</td></tr>
<tr><td>Total avancé</td><td class="r ok">${formatDT(c.total_avance)}</td></tr>
<tr class="grand"><td>Reste total</td><td class="r ${c.reste > 0 ? "due" : "ok"}">${formatDT(c.reste)}</td></tr>
</table>
${pay ? `<div class="pay">${esc(pay)}</div>` : ""}
<div class="foot">Merci pour votre confiance — ${esc(s.shop_name)}</div>
</body></html>`;
}

/** Prints the receipt HTML through a hidden iframe; the browser dialog offers « Enregistrer au format PDF ». */
export function printHtml(html) {
  return new Promise((resolve, reject) => {
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc) {
      iframe.remove();
      reject(new Error("print"));
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        resolve();
      } catch (e) {
        reject(e);
      } finally {
        setTimeout(() => iframe.remove(), 60_000);
      }
    }, 250);
  });
}

/** Downloads the receipt as a standalone HTML file (openable / printable offline). */
export function downloadFile(content, name, type) {
  const href = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 2000);
}
