import { useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { api } from "@/lib/api";
import { formatDT, initials } from "@/lib/format";

function Initials({ name }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E5E5EA] text-sm font-bold text-[#3A3A3C]">{initials(name)}</span>
  );
}

export function ClientPicker({ selected, onSelect, error }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(!selected);
  const list = useQuery({ queryKey: ["clients", ""], queryFn: () => api("/clients?q=") });
  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    const all = list.data ?? [];
    return (s ? all.filter((c) => c.name.toLowerCase().includes(s) || c.phone.includes(s)) : all).slice(0, 8);
  }, [list.data, search]);

  if (selected && !open) {
    return (
      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-[#3A3A3C]">Client *</span>
        <div data-testid="credit-form-selected-client" className="flex items-center gap-3 rounded-xl border-[1.5px] border-[#1C1C1E] bg-white p-3">
          <Initials name={selected.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-bold text-[#1C1C1E]">{selected.name}</p>
            <p className="text-[13px] text-[#8E8E93]">Reste : {formatDT(selected.reste)}</p>
          </div>
          <button
            type="button"
            data-testid="credit-form-change-client"
            onClick={() => setOpen(true)}
            className="wm-focus rounded px-1 text-sm font-bold text-[#3A3A3C] underline"
          >
            Changer
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="credit-client-search" className="text-sm font-semibold text-[#3A3A3C]">
        Client *
      </label>
      <div
        className={`flex h-[52px] items-center gap-2 rounded-xl border-[1.5px] bg-white px-4 focus-within:border-[#1C1C1E] ${
          error ? "border-[#FF3B30]" : "border-[#E5E5EA]"
        }`}
      >
        <Search className="h-[18px] w-[18px] text-[#8E8E93]" />
        <input
          id="credit-client-search"
          data-testid="credit-form-client-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher un client"
          autoComplete="off"
          className="h-full flex-1 bg-transparent text-base outline-none placeholder:text-[#8E8E93]"
        />
      </div>
      <div className="overflow-hidden rounded-xl bg-white">
        {filtered.map((c) => (
          <button
            type="button"
            key={c.id}
            data-testid={`credit-form-client-option-${c.id}`}
            onClick={() => {
              onSelect(c.id);
              setOpen(false);
            }}
            className="wm-focus flex min-h-[56px] w-full items-center gap-3 px-3 text-left transition-colors hover:bg-[#F2F2F7]"
          >
            <Initials name={c.name} />
            <span className="min-w-0 flex-1 truncate text-[15px] font-bold text-[#1C1C1E]">{c.name}</span>
            {c.reste > 0 && <span className="wm-display text-sm text-[#C93400]">{formatDT(c.reste)}</span>}
          </button>
        ))}
        {list.data && filtered.length === 0 && <p className="p-4 text-sm text-[#8E8E93]">Aucun client trouvé</p>}
        <button
          type="button"
          data-testid="credit-form-new-client-button"
          onClick={() => navigate("/clients/nouveau?from=picker")}
          className="wm-focus flex min-h-[56px] w-full items-center gap-3 px-3 text-left transition-colors hover:bg-[#F2F2F7]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1C1C1E] text-white">
            <Plus className="h-5 w-5" />
          </span>
          <span className="text-[15px] font-bold text-[#1C1C1E]">Nouveau client</span>
        </button>
      </div>
      {!!error && (
        <p data-testid="credit-form-client-error" className="text-sm font-semibold text-[#D70015]">
          {error}
        </p>
      )}
    </div>
  );
}
