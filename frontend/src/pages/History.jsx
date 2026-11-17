import { useQuery } from "@tanstack/react-query";
import { Clock, CloudOff } from "lucide-react";
import { useMemo } from "react";

import { EventRow } from "@/components/app/EventRow";
import { Button, EmptyState, Spinner } from "@/components/app/Primitives";
import { api } from "@/lib/api";
import { formatDayLabel, localDayOf } from "@/lib/format";

function groupByDay(events) {
  const map = new Map();
  for (const e of events) {
    const day = localDayOf(e.created_at);
    if (!map.has(day)) map.set(day, []);
    map.get(day).push(e);
  }
  return Array.from(map, ([day, data]) => ({ day, title: formatDayLabel(day), data }));
}

export default function HistoryPage() {
  const q = useQuery({ queryKey: ["events"], queryFn: () => api("/events?limit=500") });
  const sections = useMemo(() => groupByDay(q.data ?? []), [q.data]);

  return (
    <main data-testid="history-screen" className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pt-10">
      <header className="px-1">
        <h1 className="text-[32px] font-extrabold text-[#1C1C1E]">Historique</h1>
        <p className="text-sm text-[#8E8E93]">Toutes les opérations, tous clients</p>
      </header>
      {q.isLoading ? (
        <Spinner testId="history-loading" />
      ) : q.isError ? (
        <EmptyState
          testId="history-error"
          icon={CloudOff}
          title="Erreur de chargement"
          message={q.error.message}
          action={<Button testId="history-retry-button" label="Réessayer" onClick={() => q.refetch()} />}
        />
      ) : sections.length === 0 ? (
        <EmptyState testId="history-empty" icon={Clock} title="Aucun historique" message="Les crédits et avances apparaîtront ici." />
      ) : (
        <div data-testid="history-list" className="flex flex-col">
          {sections.map((s) => (
            <section key={s.day} data-testid={`history-day-${s.day}`}>
              <h2 className="sticky top-0 z-10 bg-[#F2F2F7] px-1 pb-2 pt-4 text-[13px] font-bold uppercase tracking-wide text-[#3A3A3C]">{s.title}</h2>
              <div className="divide-y divide-[#E5E5EA] rounded-[20px] bg-white px-4 lg:px-6">
                {s.data.map((e) => (
                  <EventRow key={e.id} event={e} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
