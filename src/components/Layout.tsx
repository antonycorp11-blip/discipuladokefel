import { Outlet, Link, useLocation } from "react-router-dom";
import {
  Home,
  BookOpen,
  Trophy,
  HeartHandshake,
  Calendar,
  User,
  LayoutDashboard,
  Sun,
  Moon,
  LogOut,
} from "lucide-react";
import { BottomNav } from "./BottomNav";
import { useAuth } from "@/context/AuthContext";
import { useDarkMode } from "@/context/DarkModeContext";
import { cn } from "@/lib/utils";

export function Layout() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const { isDark, toggleDark } = useDarkMode();
  const isLeaderOrMaster = user?.role === "lider" || user?.role === "master";

  const sidebarItems = [
    { icon: Home, label: "Início", path: "/" },
    { icon: BookOpen, label: "Bíblia", path: "/biblia" },
    { icon: Trophy, label: "Ranking ao Vivo", path: "/ranking" },
    { icon: HeartHandshake, label: "Pedidos de Oração", path: "/oracao" },
    { icon: Calendar, label: "Eventos", path: "/eventos" },
    { icon: User, label: "Meu Perfil", path: "/perfil" },
  ];

  const isBibleRoute = location.pathname === "/biblia" || location.pathname === "/biblia-leitura";

  return (
    <div className="min-h-dvh flex bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0F1523] z-40">
        <div className="px-6 py-5 flex items-center gap-3 border-b border-slate-100 dark:border-white/5">
          <img src="/logo.png" alt="Kefel" className="w-9 h-9 object-contain" />
          <div>
            <p className="font-heading font-bold text-base leading-tight text-slate-900 dark:text-white">
              Kefel
            </p>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Discipulado v2.0
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {sidebarItems.map((item) => {
            const isActive =
              item.path === "/"
                ? location.pathname === "/"
                : location.pathname.startsWith(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors",
                  isActive
                    ? "bg-[#1B3B6B] text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
                )}
              >
                <item.icon size={18} />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {isLeaderOrMaster && (
            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-white/5">
              <p className="px-3.5 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Liderança
              </p>
              <Link
                to="/gestao"
                className={cn(
                  "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors",
                  location.pathname.startsWith("/gestao")
                    ? "bg-[#1B3B6B] text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
                )}
              >
                <LayoutDashboard size={18} />
                <span>Painel de Gestão</span>
              </Link>
            </div>
          )}
        </nav>

        <div className="p-3 border-t border-slate-100 dark:border-white/5 space-y-2">
          <button
            onClick={toggleDark}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
          >
            <span className="flex items-center gap-3">
              {isDark ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} className="text-slate-500" />}
              {isDark ? "Modo Claro" : "Modo Escuro"}
            </span>
          </button>

          <div className="flex items-center gap-3 px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5">
            <Link to="/perfil" className="flex items-center gap-2.5 flex-1 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#1B3B6B] text-white flex items-center justify-center text-xs font-bold overflow-hidden shrink-0">
                {user?.avatar_url ? (
                  <img src={user.avatar_url} alt={user.nome} className="w-full h-full object-cover" />
                ) : (
                  user?.nome?.charAt(0).toUpperCase() || "K"
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate text-slate-900 dark:text-white">
                  {user?.nome}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                  {user?.role === "master" ? "Discipulador" : user?.role}
                </p>
              </div>
            </Link>
            <button
              onClick={logout}
              title="Sair"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Mobile Top Bar (oculta no leitor bíblico para maximizar área de leitura) */}
        {!isBibleRoute && (
          <header className="lg:hidden sticky top-0 z-30 bg-white/90 dark:bg-[#0F1523]/90 backdrop-blur-md border-b border-slate-200/70 dark:border-white/10 pt-safe">
            <div className="px-4 h-14 flex items-center justify-between max-w-2xl mx-auto">
              <Link to="/" className="flex items-center gap-2.5">
                <img src="/logo.png" alt="Kefel" className="w-8 h-8 object-contain" />
                <span className="font-heading font-bold text-base text-slate-900 dark:text-white">
                  Kefel
                </span>
              </Link>

              <div className="flex items-center gap-2">
                {isLeaderOrMaster && (
                  <Link
                    to="/gestao"
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors",
                      location.pathname.startsWith("/gestao")
                        ? "bg-[#1B3B6B] text-white"
                        : "bg-blue-50 dark:bg-blue-500/15 text-[#1B3B6B] dark:text-blue-300"
                    )}
                  >
                    <LayoutDashboard size={14} />
                    <span>Gestão</span>
                  </Link>
                )}

                <button
                  onClick={toggleDark}
                  aria-label="Alternar tema"
                  className="p-2 rounded-full text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                >
                  {isDark ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} />}
                </button>

                <Link
                  to="/perfil"
                  aria-label="Meu perfil"
                  className={cn(
                    "w-8 h-8 rounded-full bg-[#1B3B6B] text-white flex items-center justify-center text-xs font-bold overflow-hidden ring-2 transition-all",
                    location.pathname.startsWith("/perfil")
                      ? "ring-blue-500"
                      : "ring-transparent"
                  )}
                >
                  {user?.avatar_url ? (
                    <img src={user.avatar_url} alt={user.nome} className="w-full h-full object-cover" />
                  ) : (
                    user?.nome?.charAt(0).toUpperCase() || "K"
                  )}
                </Link>
              </div>
            </div>
          </header>
        )}

        <main className={cn("flex-1 w-full mx-auto", isBibleRoute ? "pb-20 lg:pb-0" : "pb-24 lg:pb-10")}>
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <BottomNav />
    </div>
  );
}
