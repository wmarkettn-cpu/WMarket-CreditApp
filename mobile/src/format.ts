import { format } from "date-fns";
import { fr } from "date-fns/locale";

export function formatDT(n: number): string {
  const [i, d] = Math.abs(n).toFixed(3).split(".");
  const dec = d.replace(/0+$/, "");
  const int = i.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${n < 0 ? "-" : ""}${int}${dec ? "," + dec : ""} DT`;
}

/** Parses "1 050,5" / "1050.5" → number; NaN when invalid. */
export function parseAmount(s: string): number {
  const clean = s.replace(/\s/g, "").replace(",", ".");
  if (!clean || !/^\d*\.?\d{0,3}$/.test(clean)) return NaN;
  return Number(clean);
}

export const toMillimes = (n: number) => Math.round(n * 1000);

export function todayISO(): string {
  return format(new Date(), "yyyy-MM-dd");
}

export function isoToDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function shiftISO(iso: string, days: number): string {
  const d = isoToDate(iso);
  d.setDate(d.getDate() + days);
  return format(d, "yyyy-MM-dd");
}

export function formatDate(iso: string): string {
  return format(isoToDate(iso), "dd/MM/yyyy");
}

export function formatDayLabel(iso: string): string {
  const t = todayISO();
  if (iso === t) return "Aujourd'hui";
  if (iso === shiftISO(t, -1)) return "Hier";
  return format(isoToDate(iso), "EEEE d MMMM yyyy", { locale: fr });
}

export function formatTime(isoDateTime: string): string {
  return format(new Date(isoDateTime), "HH:mm");
}

export function formatDateTime(isoDateTime: string): string {
  return format(new Date(isoDateTime), "dd/MM/yyyy 'à' HH:mm");
}

export function localDayOf(isoDateTime: string): string {
  return format(new Date(isoDateTime), "yyyy-MM-dd");
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}
