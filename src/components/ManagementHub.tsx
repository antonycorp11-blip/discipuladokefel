import { useSearchParams } from "react-router-dom";
import {
  FileText,
  BarChart3,
  Users,
  UserCog,
  ShieldCheck,
  UserPlus,
  Cake,
  BookHeart,
  QrCode,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { AdminReports } from "./AdminReports";
import { Analytics } from "./Analytics";
import { CellManagement } from "./CellManagement";
import { UserManagement } from "./UserManagement";
import { LeaderInvitesPanel } from "./LeaderInvitesPanel";
import { MemberPreRegisterPanel } from "./MemberPreRegisterPanel";
import { CareAndCelebrationsPanel } from "./CareAndCelebrationsPanel";
import { ContentManagerPanel } from "./ContentManagerPanel";
import { WorshipQRPanel } from "./WorshipQRPanel";

type HubTab =
  | "lideres"
  | "membros"
  | "cuidado"
  | "conteudo"
  | "culto-qr"
  | "celulas"
  | "relatorios"
  | "analise"
  | "usuarios";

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
    { id: "lideres", label: "Líderes", icon: ShieldCheck, masterOnly: true },
    { id: "membros", label: "Cadastrar Membros", icon: UserPlus },
    { id: "cuidado", label: "Aniversários & Batismo", icon: Cake },
    { id: "conteudo", label: "Devocional & Estudo", icon: BookHeart },
    { id: "culto-qr", label: "QR do Culto", icon: QrCode, masterOnly: true },
    { id: "celulas", label: isMaster ? "Células" : "Minha Célula", icon: Users },
    { id: "relatorios", label: "Relatórios", icon: FileText },
    { id: "analise", label: "Indicadores", icon: BarChart3, masterOnly: true },
    { id: "usuarios", label: "Usuários", icon: UserCog, masterOnly: true },
  ];

  const allowedTabs = tabs.filter((t) => !t.masterOnly || isMaster);
  const defaultTab: HubTab = isMaster ? "lideres" : "membros";
  const requestedTab = (searchParams.get("tab") || defaultTab) as HubTab;
  const activeTab: HubTab = allowedTabs.some((t) => t.id === requestedTab)
    ? requestedTab
    : defaultTab;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-10 space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-600 dark:text-amber-400">
          {isMaster ? "Administração Geral" : "Área do Líder"}
        </p>
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5">
          Painel de Gestão
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          {isMaster
            ? "Crie células, convide líderes com link exclusivo, cadastre membros e acompanhe relatórios."
            : "Cadastre os membros da sua célula, envie o link de 1º acesso e registre relatórios."}
        </p>
      </div>

      {/* Tabs Premium */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {allowedTabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSearchParams({ tab: t.id }, { replace: true })}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shrink-0 ${
                active
                  ? "btn-premium text-white"
                  : "card-premium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Icon size={15} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      <div>
        {activeTab === "lideres" && isMaster && <LeaderInvitesPanel />}
        {activeTab === "membros" && <MemberPreRegisterPanel />}
        {activeTab === "cuidado" && <CareAndCelebrationsPanel />}
        {activeTab === "conteudo" && <ContentManagerPanel />}
        {activeTab === "culto-qr" && isMaster && <WorshipQRPanel />}
        {activeTab === "celulas" && <CellManagement embedded />}
        {activeTab === "relatorios" && <AdminReports embedded />}
        {activeTab === "analise" && isMaster && <Analytics embedded />}
        {activeTab === "usuarios" && isMaster && <UserManagement embedded />}
      </div>
    </div>
  );
}
