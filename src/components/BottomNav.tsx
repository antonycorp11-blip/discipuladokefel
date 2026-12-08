import { Home, BookOpen, Trophy, HeartHandshake, Calendar } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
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
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-[#0F1523]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-white/10 pb-safe">
      <div className="max-w-2xl mx-auto grid grid-cols-5 h-16 px-1">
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
                "flex flex-col items-center justify-center gap-1 transition-colors relative",
                isActive
                  ? "text-[#1B3B6B] dark:text-blue-400"
                  : "text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300"
              )}
            >
              {isActive && (
                <span className="absolute top-0 w-8 h-0.5 rounded-full bg-[#1B3B6B] dark:bg-blue-400" />
              )}
              <item.icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.9} />
              <span className={cn("text-[10px]", isActive ? "font-bold" : "font-medium")}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
