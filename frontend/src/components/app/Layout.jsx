import { Clock, Home, Lock, Settings, Users } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";

import { WhatsAppIcon } from "@/components/app/Primitives";
import { useAuth } from "@/lib/auth";
import { useSettings } from "@/lib/queryClient";

const NAV = [
  { to: "/", label: "Accueil", icon: Home, testId: "nav-accueil", end: true },
  { to: "/clients", label: "Clients", icon: Users, testId: "nav-clients" },
  { to: "/historique", label: "Historique", icon: Clock, testId: "nav-historique" },
  { to: "/rappels", label: "Rappels", icon: WhatsAppIcon, testId: "nav-rappels" },
  { to: "/parametres", label: "Paramètres", icon: Settings, testId: "nav-parametres" },
];

function Sidebar() {
  const { lock } = useAuth();
  const settings = useSettings();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[#E5E5EA] bg-white px-4 py-6 lg:flex">
      <div className="mb-8 flex items-center gap-3 px-2">
        <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#1C1C1E] text-white">
          <span className="wm-display text-lg">W</span>
        </div>
        <div className="min-w-0">
          <p data-testid="sidebar-shop-name" className="truncate text-base font-extrabold text-[#1C1C1E]">
            {settings.data?.shop_name ?? "WMarket"}
          </p>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#8E8E93]">Crédits</p>
        </div>
      </div>
      <nav className="flex flex-1 flex-col gap-1" aria-label="Navigation principale">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            data-testid={n.testId}
            className={({ isActive }) =>
              `wm-focus flex min-h-[46px] items-center gap-3 rounded-xl px-3 text-[15px] font-semibold transition-colors ${
                isActive ? "bg-[#1C1C1E] text-white" : "text-[#3A3A3C] hover:bg-[#F2F2F7]"
              }`
            }
          >
            <n.icon className="h-5 w-5" />
            {n.label}
          </NavLink>
        ))}
      </nav>
      <button
        type="button"
        data-testid="sidebar-lock-button"
        onClick={lock}
        className="wm-focus flex min-h-[46px] items-center gap-3 rounded-xl px-3 text-[15px] font-semibold text-[#3A3A3C] transition-colors hover:bg-[#F2F2F7]"
      >
        <Lock className="h-5 w-5" />
        Verrouiller
      </button>
    </aside>
  );
}

function BottomNav() {
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[#E5E5EA] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      {NAV.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.end}
          data-testid={`tab-${n.testId.slice(4)}`}
          className={({ isActive }) =>
            `wm-focus flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
              isActive ? "text-[#1C1C1E]" : "text-[#8E8E93]"
            }`
          }
        >
          <n.icon className="h-6 w-6" />
          {n.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function Layout() {
  return (
    <div className="min-h-screen bg-[#F2F2F7]">
      <Sidebar />
      <div className="pb-24 lg:pb-0 lg:pl-64">
        <Outlet />
      </div>
      <BottomNav />
    </div>
  );
}
