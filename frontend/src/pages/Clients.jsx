import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { BookOpen, ChevronRight, CloudOff, Plus, Search, UserPlus, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Button, EmptyState, Spinner } from "@/components/app/Primitives";
import { api } from "@/lib/api";
import { formatDate, formatDT, initials } from "@/lib/format";

function Avatar({ client }) {
  const owes = client.reste > 0;
  return (
    <span
      className={`flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full text-base font-bold ${
        owes ? "bg-[#FFF1E0] text-[#C93400]" : "bg-[#E5E5EA] text-[#3A3A3C]"
      }`}
    >
      {initials(client.name)}
    </span>
  );
}

const COLS = "md:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_1fr_1fr_1fr_110px_20px]";

function ClientRow({ client }) {
  const navigate = useNavigate();
  const owes = client.reste > 0;
  return (
    <button
      type="button"
      data-testid={`client-row-${client.id}`}
      onClick={() => navigate(`/clients/${client.id}`)}
      className={`wm-focus grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-white p-3 text-left transition-colors hover:bg-[#FAFAFC] md:min-h-[64px] md:gap-4 md:rounded-none md:px-5 ${COLS}`}
    >
      <span className="flex min-w-0 items-center gap-3 md:col-auto">
        <Avatar client={client} />
        <span className="hidden min-w-0 md:block">
          <span className="block truncate text-base font-bold text-[#1C1C1E]">{client.name}</span>
          {!!client.note && <span className="block truncate text-xs text-[#8E8E93]">{client.note}</span>}
        </span>
      </span>
      <span className="min-w-0">
        <span className="block truncate text-base font-bold text-[#1C1C1E] md:hidden">{client.name}</span>
        <span className="block truncate text-[13px] text-[#8E8E93] md:text-sm md:text-[#3A3A3C]">{client.phone || "Pas de téléphone"}</span>
      </span>
      <span className="wm-display-medium hidden text-right text-[15px] text-[#1C1C1E] md:block">{formatDT(client.total_achats)}</span>
      <span className="wm-display-medium hidden text-right text-[15px] text-[#248A3D] md:block">{formatDT(client.total_avance)}</span>
      <span className="flex flex-col items-end">
        <span data-testid={`client-row-reste-${client.id}`} className={`wm-display whitespace-nowrap text-[17px] ${owes ? "text-[#C93400]" : "text-[#248A3D]"}`}>
          {owes ? formatDT(client.reste) : "Soldé"}
        </span>
        {owes && <span className="text-[11px] text-[#8E8E93] md:hidden">reste</span>}
      </span>
      <span className="hidden text-xs text-[#8E8E93] md:block">{client.last_reminder_at ? formatDate(client.last_reminder_at.slice(0, 10)) : "—"}</span>
      <ChevronRight className="hidden h-5 w-5 text-[#C7C7CC] md:block" />
    </button>
  );
}

function TableHead() {
  return (
    <div className={`hidden gap-4 border-b border-[#E5E5EA] bg-[#FAFAFC] px-5 py-3 text-[11px] font-bold uppercase tracking-wide text-[#8E8E93] md:grid ${COLS}`}>
      <span>Client</span>
      <span>Téléphone</span>
      <span className="text-right">Total achats</span>
      <span className="text-right">Avancé</span>
      <span className="text-right">Reste</span>
      <span>Dernier rappel</span>
      <span />
    </div>
  );
}

export default function ClientsPage() {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setSearch(text.trim()), 250);
    return () => clearTimeout(t);
  }, [text]);

  const q = useQuery({
    queryKey: ["clients", search],
    queryFn: () => api(`/clients?q=${encodeURIComponent(search)}`),
    placeholderData: keepPreviousData,
  });

  return (
    <main data-testid="clients-screen" className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pt-10">
      <header className="flex items-center justify-between gap-3 px-1">
        <div>
          <h1 className="text-[32px] font-extrabold text-[#1C1C1E]">Clients</h1>
          <p data-testid="clients-count" className="min-h-[18px] text-[13px] font-semibold text-[#8E8E93]">
            {q.data ? `${q.data.length} client${q.data.length > 1 ? "s" : ""}` : " "}
          </p>
        </div>
        <button
          type="button"
          data-testid="clients-add-button"
          onClick={() => navigate("/clients/nouveau")}
          className="wm-focus inline-flex h-12 min-w-12 items-center justify-center gap-2 rounded-full bg-[#1C1C1E] px-3 text-white transition-colors hover:bg-[#3A3A3C] sm:px-5"
        >
          <Plus className="h-6 w-6" />
          <span className="hidden font-bold sm:inline">Nouveau client</span>
        </button>
      </header>

      <label className="flex h-[52px] items-center gap-2 rounded-xl bg-[#E5E5EA] px-4 focus-within:ring-2 focus-within:ring-[#1C1C1E]/20 md:max-w-md">
        <Search className="h-5 w-5 text-[#8E8E93]" />
        <span className="sr-only">Rechercher un client</span>
        <input
          data-testid="clients-search-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Rechercher par nom ou téléphone"
          className="h-full flex-1 bg-transparent text-base text-[#1C1C1E] outline-none placeholder:text-[#8E8E93]"
          autoComplete="off"
        />
        {!!text && (
          <button type="button" data-testid="clients-search-clear" aria-label="Effacer la recherche" onClick={() => setText("")} className="wm-focus rounded-full">
            <XCircle className="h-5 w-5 text-[#8E8E93]" />
          </button>
        )}
      </label>

      {q.isLoading ? (
        <Spinner testId="clients-loading" />
      ) : q.isError ? (
        <EmptyState
          testId="clients-error"
          icon={CloudOff}
          title="Erreur de chargement"
          message={q.error.message}
          action={<Button testId="clients-retry-button" label="Réessayer" onClick={() => q.refetch()} />}
        />
      ) : q.data.length === 0 ? (
        search ? (
          <EmptyState testId="clients-search-empty" icon={Search} title="Aucun résultat" message={`Aucun client ne correspond à « ${search} »`} />
        ) : (
          <EmptyState
            testId="clients-empty"
            icon={BookOpen}
            title="Aucun client ajouté"
            message="Ajoutez votre premier client pour commencer à suivre ses crédits."
            action={<Button testId="clients-empty-add-button" label="Ajouter un client" icon={UserPlus} onClick={() => navigate("/clients/nouveau")} />}
          />
        )
      ) : (
        <div data-testid="clients-list" className="flex flex-col gap-2 md:gap-0 md:divide-y md:divide-[#F2F2F7] md:overflow-hidden md:rounded-[20px] md:bg-white">
          <TableHead />
          {q.data.map((c) => (
            <ClientRow key={c.id} client={c} />
          ))}
        </div>
      )}
    </main>
  );
}
