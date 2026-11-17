import { useQuery } from "@tanstack/react-query";
import { ChevronRight, PlusCircle, Settings, ShoppingCart, UserPlus, Users } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { EventRow } from "@/components/app/EventRow";
import { Button, WhatsAppIcon } from "@/components/app/Primitives";
import { api } from "@/lib/api";
import { formatDayLabel, formatDT, monthLabel, todayISO } from "@/lib/format";
import { useSettings } from "@/lib/queryClient";

/** Short bar label: 1250 → "1,3k", 850 → "850". */
function compact(n) {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(".", ",")}k`;
  return String(Math.round(n));
}

function Hero({ q }) {
  const d = q.data;
  return (
    <section data-testid="home-hero-card" className="wm-rise flex flex-col gap-2 rounded-[20px] bg-[#2C2C2E] p-6 text-white lg:col-span-2 lg:p-8">
      <p className="text-sm font-semibold opacity-75">Total reste à encaisser</p>
      {q.isLoading ? (
        <div className="my-6 h-10 w-56 animate-pulse rounded-lg bg-white/10" />
      ) : q.isError ? (
        <div className="mt-2 flex flex-col items-start gap-3">
          <p className="text-[13px] opacity-70">Impossible de charger les données.</p>
          <Button testId="home-retry-button" label="Réessayer" variant="secondary" onClick={() => q.refetch()} />
        </div>
      ) : (
        <>
          <p
            data-testid="home-total-reste"
            className={`wm-display truncate text-[40px] leading-tight lg:text-[52px] ${d.total_reste > 0 ? "text-[#FF9500]" : "text-[#34C759]"}`}
          >
            {formatDT(d.total_reste)}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#3A3A3C] px-3 py-1.5 text-[13px] font-bold">
              <Users className="h-3.5 w-3.5" />
              <span data-testid="home-clients-with-debt">
                {d.clients_with_debt} client{d.clients_with_debt > 1 ? "s" : ""} avec crédit
              </span>
            </span>
            <span className="text-[13px] opacity-70">sur {d.clients_count} au total</span>
          </div>
          {d.total_reste === 0 && <p className="text-[13px] opacity-70">Aucun crédit en cours</p>}
        </>
      )}
    </section>
  );
}

function Stats({ d }) {
  return (
    <div className="wm-rise grid grid-cols-2 gap-3 lg:grid-cols-1" style={{ animationDelay: "40ms" }}>
      <div className="flex flex-col gap-1 rounded-[20px] bg-white p-4 lg:p-5">
        <p className="text-[13px] font-semibold text-[#8E8E93]">Encaissé ce mois</p>
        <p data-testid="home-month-collections" className="wm-display truncate text-2xl text-[#248A3D]">
          {formatDT(d?.month_collections ?? 0)}
        </p>
      </div>
      <div className="flex flex-col gap-1 rounded-[20px] bg-white p-4 lg:p-5">
        <p className="text-[13px] font-semibold text-[#8E8E93]">Clients débiteurs</p>
        <p data-testid="home-debtors-count" className="wm-display text-2xl text-[#C93400]">
          {d?.clients_with_debt ?? 0}
        </p>
      </div>
    </div>
  );
}

function QuickAction({ icon: Icon, label, to, testId }) {
  return (
    <Link
      to={to}
      data-testid={testId}
      className="wm-focus group relative flex min-h-[120px] flex-col justify-between rounded-[20px] bg-white p-4 transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(0,0,0,0.06)] active:scale-[0.98]"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-[#E5E5EA]">
        <Icon className="h-6 w-6 text-[#1C1C1E]" />
      </span>
      <span className="mt-3 text-base font-bold text-[#1C1C1E]">{label}</span>
      <PlusCircle className="absolute right-4 top-4 h-[22px] w-[22px] text-[#1C1C1E] transition-transform group-hover:rotate-90" />
    </Link>
  );
}

function RemindersBanner({ d }) {
  return (
    <Link
      to="/rappels"
      data-testid="home-reminders-button"
      className="wm-focus flex flex-1 items-center gap-3 rounded-[20px] bg-white p-4 transition-all hover:shadow-[0_8px_24px_rgba(0,0,0,0.06)]"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#1FA855] text-white">
        <WhatsAppIcon className="h-[22px] w-[22px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold text-[#1C1C1E]">Rappels groupés</span>
        <span data-testid="home-reminders-count" className="block text-[13px] text-[#8E8E93]">
          {d?.reminders_due
            ? `${d.reminders_due} client${d.reminders_due > 1 ? "s" : ""} à relancer sur WhatsApp (+30 jours)`
            : "Aucun client à relancer sur WhatsApp"}
          {d?.reminders_no_phone ? ` · ${d.reminders_no_phone} sans téléphone` : ""}
        </span>
      </span>
      <ChevronRight className="h-5 w-5 text-[#8E8E93]" />
    </Link>
  );
}

function TopDebtors({ list }) {
  const navigate = useNavigate();
  return (
    <section className="flex flex-col gap-3">
      <h2 className="px-1 text-xl font-extrabold text-[#1C1C1E]">Ils doivent le plus</h2>
      <div data-testid="home-top-debtors" className="divide-y divide-[#E5E5EA] rounded-[20px] bg-white px-4">
        {list.map((t, i) => (
          <button
            type="button"
            key={t.id}
            data-testid={`home-top-debtor-${t.id}`}
            onClick={() => navigate(`/clients/${t.id}`)}
            className="wm-focus flex min-h-[60px] w-full items-center gap-3 text-left transition-opacity hover:opacity-80"
          >
            <span className="wm-display w-6 text-base text-[#8E8E93]">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold text-[#1C1C1E]">{t.name}</span>
              {!!t.phone && <span className="block text-xs text-[#8E8E93]">{t.phone}</span>}
            </span>
            <span className="wm-display whitespace-nowrap text-base text-[#C93400]">{formatDT(t.reste)}</span>
            <ChevronRight className="h-[18px] w-[18px] text-[#8E8E93]" />
          </button>
        ))}
      </div>
    </section>
  );
}

function MonthlyChart({ data }) {
  const max = Math.max(...data.map((m) => m.total), 1);
  const total = data.reduce((s, m) => s + m.total, 0);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="px-1 text-xl font-extrabold text-[#1C1C1E]">Encaissements · 6 mois</h2>
      <div data-testid="home-monthly-chart" className="flex flex-col gap-3 rounded-[20px] bg-white p-4">
        <div className="flex h-[170px] gap-2">
          {data.map((m, i) => {
            const current = i === data.length - 1;
            return (
              <div key={m.month} data-testid={`home-chart-month-${m.month}`} className="flex flex-1 flex-col items-center gap-1" title={formatDT(m.total)}>
                <span className="wm-display-medium h-4 text-[11px] text-[#3A3A3C]">{m.total > 0 ? compact(m.total) : "–"}</span>
                <div className="flex w-[70%] flex-1 flex-col justify-end overflow-hidden rounded-md bg-[#F2F2F7]">
                  <div
                    className={`w-full rounded-md transition-[height] duration-700 ${current ? "bg-[#34C759]" : "bg-[#C7C7CC]"}`}
                    style={{ height: `${Math.max(m.total > 0 ? 6 : 0, (m.total / max) * 100)}%` }}
                  />
                </div>
                <span className={`text-xs capitalize ${current ? "font-bold text-[#1C1C1E]" : "font-semibold text-[#8E8E93]"}`}>{monthLabel(m.month)}</span>
              </div>
            );
          })}
        </div>
        <p className="text-[13px] font-semibold text-[#3A3A3C]">Total 6 mois : {formatDT(total)}</p>
      </div>
    </section>
  );
}

function RecentActivity({ d }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-xl font-extrabold text-[#1C1C1E]">Activité récente</h2>
        <Link to="/historique" data-testid="home-see-history-button" className="wm-focus rounded text-sm font-bold text-[#3A3A3C] hover:underline">
          Tout voir
        </Link>
      </div>
      <div className="divide-y divide-[#E5E5EA] rounded-[20px] bg-white px-4">
        {d && d.recent_events.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#8E8E93]">Aucune activité pour le moment. Ajoutez votre premier client.</p>
        ) : (
          d?.recent_events.map((e) => <EventRow key={e.id} event={e} />)
        )}
      </div>
    </section>
  );
}

export default function HomePage() {
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => api(`/dashboard?today=${todayISO()}`) });
  const settings = useSettings();
  const d = q.data;

  return (
    <main data-testid="home-screen" className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pt-10">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold capitalize text-[#8E8E93]">{formatDayLabel(todayISO())}</p>
          <h1 data-testid="home-shop-name" className="truncate text-[32px] font-extrabold text-[#1C1C1E]">
            {settings.data?.shop_name ?? "WMarket"}
          </h1>
        </div>
        <Link
          to="/parametres"
          data-testid="home-settings-button"
          aria-label="Paramètres"
          className="wm-focus flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1C1C1E] text-white transition-colors hover:bg-[#3A3A3C] lg:hidden"
        >
          <Settings className="h-[22px] w-[22px]" />
        </Link>
      </header>

      <div className="grid gap-4 lg:grid-cols-3">
        <Hero q={q} />
        <Stats d={d} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <QuickAction testId="home-new-client-button" icon={UserPlus} label="Nouveau client" to="/clients/nouveau" />
        <QuickAction testId="home-new-credit-button" icon={ShoppingCart} label="Nouveau crédit" to="/credit" />
        <div className="col-span-2 flex">
          <RemindersBanner d={d} />
        </div>
      </div>

      {d && (
        <div className="grid gap-6 lg:grid-cols-2">
          {d.top_debtors.length > 0 && <TopDebtors list={d.top_debtors} />}
          <MonthlyChart data={d.monthly} />
        </div>
      )}

      <RecentActivity d={d} />
    </main>
  );
}
