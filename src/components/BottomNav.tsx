import { Home, BookOpen, Trophy, HeartHandshake, Calendar } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { icon: Home, label: "Início", path: "/" },
  { icon: BookOpen, label: "Bíblia", path: "/biblia" },
  { icon: Trophy, label: "Ranking", path: "/ranking" },
  { icon: HeartHandshake, label: "Oração", path: "/oracao" },
  { icon: Calendar, label: "Eventos", path: "/eventos" },
];

export function BottomNav() {
  const location = useLocation();

  return (
    <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 px-3 pb-3 pb-safe pointer-events-none">
      <nav className="pointer-events-auto max-w-md mx-auto dock-glass rounded-3xl px-2 py-1.5">
        <div className="grid grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.path === "/"
                ? location.pathname === "/"
                : location.pathname.startsWith(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  "flex flex-col items-center justify-center py-1.5 rounded-2xl relative transition-colors",
                  isActive
                    ? "text-[#1B3B6B] dark:text-white"
                    : "text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300"
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="dock-active-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-2xl bg-blue-500/12 dark:bg-blue-500/20 border border-blue-500/15 dark:border-blue-400/20"
                  />
                )}
                <item.icon className="w-5 h-5 relative z-10" strokeWidth={isActive ? 2.4 : 1.9} />
                <span
                  className={cn(
                    "text-[10px] mt-0.5 relative z-10",
                    isActive ? "font-bold" : "font-medium"
                  )}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
