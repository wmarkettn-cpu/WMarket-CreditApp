import { format } from "date-fns";
import { fr } from "date-fns/locale";

export function formatDT(n) {
  const [i, d] = Math.abs(n).toFixed(3).split(".");
  const dec = d.replace(/0+$/, "");
  const int = i.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${n < 0 ? "-" : ""}${int}${dec ? "," + dec : ""} DT`;
}

/** Parses "1 050,5" / "1050.5" → number; NaN when invalid. */
export function parseAmount(s) {
  const clean = s.replace(/\s/g, "").replace(",", ".");
  if (!clean || !/^\d*\.?\d{0,3}$/.test(clean)) return NaN;
  return Number(clean);
}

export const toMillimes = (n) => Math.round(n * 1000);

export function todayISO() {
  return format(new Date(), "yyyy-MM-dd");
}

export function isoToDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function shiftISO(iso, days) {
  const d = isoToDate(iso);
  d.setDate(d.getDate() + days);
  return format(d, "yyyy-MM-dd");
}

export function formatDate(iso) {
  return format(isoToDate(iso), "dd/MM/yyyy");
}

export function formatDayLabel(iso) {
  const t = todayISO();
  if (iso === t) return "Aujourd'hui";
  if (iso === shiftISO(t, -1)) return "Hier";
  return format(isoToDate(iso), "EEEE d MMMM yyyy", { locale: fr });
}

export function formatTime(isoDateTime) {
  return format(new Date(isoDateTime), "HH:mm");
}

export function formatDateTime(isoDateTime) {
  return format(new Date(isoDateTime), "dd/MM/yyyy 'à' HH:mm");
}

export function localDayOf(isoDateTime) {
  return format(new Date(isoDateTime), "yyyy-MM-dd");
}

export function monthLabel(month) {
  return format(isoToDate(`${month}-01`), "MMM", { locale: fr }).replace(".", "");
}

export function initials(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}
