import { useSearchParams } from "react-router-dom";
import { FileText, BarChart3, Users, UserCog } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { AdminReports } from "./AdminReports";
import { Analytics } from "./Analytics";
import { CellManagement } from "./CellManagement";
import { UserManagement } from "./UserManagement";

type HubTab = "relatorios" | "analise" | "celulas" | "usuarios";

export function ManagementHub() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const isMaster = user?.role === "master";
  const isLeader = user?.role === "lider";

  if (!isMaster && !isLeader) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center text-slate-500">
        Acesso restrito a líderes e discipuladores.
      </div>
    );
  }

  const tabs: Array<{ id: HubTab; label: string; icon: any; masterOnly?: boolean }> = [
    { id: "relatorios", label: "Relatórios", icon: FileText },
    { id: "analise", label: "Indicadores", icon: BarChart3, masterOnly: true },
    { id: "celulas", label: "Células", icon: Users },
    { id: "usuarios", label: "Usuários", icon: UserCog, masterOnly: true },
  ];

  const allowedTabs = tabs.filter((t) => !t.masterOnly || isMaster);
  const requestedTab = (searchParams.get("tab") || "relatorios") as HubTab;
  const activeTab: HubTab = allowedTabs.some((t) => t.id === requestedTab)
    ? requestedTab
    : "relatorios";

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-6">
      <div>
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Painel de Gestão
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          {isMaster
            ? "Relatórios unificados, indicadores de crescimento, células e usuários."
            : "Envie os relatórios da sua célula e acompanhe seus membros."}
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {allowedTabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSearchParams({ tab: t.id }, { replace: true })}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                active
                  ? "bg-[#1B3B6B] text-white shadow-sm"
                  : "bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-slate-300"
              }`}
            >
              <Icon size={15} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      <div>
        {activeTab === "relatorios" && <AdminReports embedded />}
        {activeTab === "analise" && isMaster && <Analytics embedded />}
        {activeTab === "celulas" && <CellManagement embedded />}
        {activeTab === "usuarios" && isMaster && <UserManagement embedded />}
      </div>
    </div>
  );
}
