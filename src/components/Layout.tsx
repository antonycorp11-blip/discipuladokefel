import { useState, useEffect } from "react";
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
  Smartphone,
} from "lucide-react";
import { BottomNav } from "./BottomNav";
import { InstallAppGuide } from "./InstallAppGuide";
import { useAuth } from "@/context/AuthContext";
import { useDarkMode } from "@/context/DarkModeContext";
import { cn } from "@/lib/utils";

export function Layout() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const { isDark, toggleDark } = useDarkMode();
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  const isLeaderOrMaster = user?.role === "lider" || user?.role === "master";
  const isBibleRoute = location.pathname === "/biblia" || location.pathname === "/biblia-leitura";

  // Mostra o guia animado automaticamente logo após o primeiro cadastro (se não estiver em modo standalone PWA)
  useEffect(() => {
    const shouldPrompt = sessionStorage.getItem("kefel_show_install_guide");
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true;

    if (shouldPrompt === "1" && !isStandalone) {
      sessionStorage.removeItem("kefel_show_install_guide");
      const timer = setTimeout(() => setShowInstallGuide(true), 600);
      return () => clearTimeout(timer);
    }
  }, []);

  const sidebarItems = [
    { icon: Home, label: "Início", path: "/" },
    { icon: BookOpen, label: "Bíblia", path: "/biblia" },
    { icon: Trophy, label: "Ranking ao Vivo", path: "/ranking" },
    { icon: HeartHandshake, label: "Pedidos de Oração", path: "/oracao" },
    { icon: Calendar, label: "Eventos", path: "/eventos" },
    { icon: User, label: "Meu Perfil", path: "/perfil" },
  ];

  return (
    <div className="min-h-dvh flex bg-ambient text-slate-900 dark:text-slate-100 transition-colors">
      {/* Desktop Sidebar Premium */}
      <aside className="hidden lg:flex lg:flex-col lg:w-68 lg:fixed lg:inset-y-0 border-r border-slate-200/70 dark:border-white/10 bg-white/80 dark:bg-[#0A1022]/85 backdrop-blur-2xl z-40">
        <div className="px-6 py-6 flex items-center gap-3.5 border-b border-slate-200/60 dark:border-white/10">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#1B3B6B] to-[#2563EB] p-1.5 shadow-lg shadow-blue-900/20 flex items-center justify-center">
            <img src="/logo.png" alt="Kefel" className="w-full h-full object-contain brightness-0 invert" />
          </div>
          <div>
            <p className="font-heading font-extrabold text-base leading-tight text-slate-900 dark:text-white">
              Kefel
            </p>
            <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              Discipulado
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3.5 py-5 space-y-1.5 overflow-y-auto">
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
                  "flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all",
                  isActive
                    ? "btn-premium text-white"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/5"
                )}
              >
                <item.icon size={18} />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {isLeaderOrMaster && (
            <div className="pt-5 mt-5 border-t border-slate-200/60 dark:border-white/10">
              <p className="px-4 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
                Liderança
              </p>
              <Link
                to="/gestao"
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all",
                  location.pathname.startsWith("/gestao")
                    ? "btn-premium text-white"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/5"
                )}
              >
                <LayoutDashboard size={18} />
                <span>Painel de Gestão</span>
              </Link>
            </div>
          )}
        </nav>

        <div className="p-3.5 border-t border-slate-200/60 dark:border-white/10 space-y-2">
          <button
            onClick={() => setShowInstallGuide(true)}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold text-[#1B3B6B] dark:text-blue-300 bg-blue-50/80 dark:bg-blue-500/10 hover:bg-blue-100/80 dark:hover:bg-blue-500/20 transition-colors"
          >
            <Smartphone size={16} />
            <span>Como instalar no celular</span>
          </button>

          <button
            onClick={toggleDark}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors"
          >
            {isDark ? <Sun size={16} className="text-amber-400" /> : <Moon size={16} className="text-slate-500" />}
            <span>{isDark ? "Tema Claro" : "Tema Escuro"}</span>
          </button>

          <div className="flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200/60 dark:border-white/5">
            <Link to="/perfil" className="flex items-center gap-2.5 flex-1 min-w-0">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#1B3B6B] to-[#2563EB] text-white flex items-center justify-center text-xs font-bold overflow-hidden shrink-0 shadow-sm">
                {user?.avatar_url ? (
                  <img src={user.avatar_url} alt={user.nome} className="w-full h-full object-cover" />
                ) : (
                  user?.nome?.charAt(0).toUpperCase() || "K"
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate text-slate-900 dark:text-white">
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

      {/* Main Content */}
      <div className="flex-1 flex flex-col lg:pl-68 min-w-0">
        {!isBibleRoute && (
          <header className="lg:hidden sticky top-0 z-30 bg-white/75 dark:bg-[#080D1C]/80 backdrop-blur-xl border-b border-white/60 dark:border-white/10 pt-safe">
            <div className="px-4 h-15 flex items-center justify-between max-w-2xl mx-auto">
              <Link to="/" className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#1B3B6B] to-[#2563EB] p-1 shadow-md shadow-blue-900/20 flex items-center justify-center">
                  <img src="/logo.png" alt="Kefel" className="w-full h-full object-contain brightness-0 invert" />
                </div>
                <span className="font-heading font-extrabold text-base text-slate-900 dark:text-white">
                  Kefel
                </span>
              </Link>

              <div className="flex items-center gap-1.5">
                {isLeaderOrMaster && (
                  <Link
                    to="/gestao"
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all",
                      location.pathname.startsWith("/gestao")
                        ? "btn-premium text-white"
                        : "bg-blue-500/10 text-[#1B3B6B] dark:text-blue-300 border border-blue-500/15"
                    )}
                  >
                    <LayoutDashboard size={13} />
                    <span>Gestão</span>
                  </Link>
                )}

                <button
                  onClick={() => setShowInstallGuide(true)}
                  aria-label="Salvar na tela inicial"
                  className="p-2 rounded-full text-[#1B3B6B] dark:text-blue-300 hover:bg-blue-500/10 transition-colors"
                >
                  <Smartphone size={17} />
                </button>

                <button
                  onClick={toggleDark}
                  aria-label="Alternar tema"
                  className="p-2 rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors"
                >
                  {isDark ? <Sun size={17} className="text-amber-400" /> : <Moon size={17} />}
                </button>

                <Link
                  to="/perfil"
                  aria-label="Meu perfil"
                  className={cn(
                    "w-8 h-8 rounded-full bg-gradient-to-br from-[#1B3B6B] to-[#2563EB] text-white flex items-center justify-center text-xs font-bold overflow-hidden ring-2 transition-all shadow-sm",
                    location.pathname.startsWith("/perfil")
                      ? "ring-amber-400"
                      : "ring-white/80 dark:ring-white/15"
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

        <main className={cn("flex-1 w-full mx-auto", isBibleRoute ? "pb-24 lg:pb-0" : "pb-28 lg:pb-12")}>
          <Outlet />
        </main>
      </div>

      {/* Floating Dock Mobile Navigation */}
      <BottomNav />

      {/* Modal Guia Animado de Instalação PWA */}
      <InstallAppGuide open={showInstallGuide} onClose={() => setShowInstallGuide(false)} />
    </div>
  );
}
