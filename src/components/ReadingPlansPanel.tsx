import { useState } from "react";
import { Flame, CheckCircle2, BookOpen, ChevronRight, ChevronLeft, Trophy } from "lucide-react";
import { READING_PLANS, type ReadingPlan } from "@/data/readingPlans";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

export function ReadingPlansPanel({
  onOpenChapter,
}: {
  onOpenChapter: (bookId: string, chapter: number) => void;
}) {
  const { user, setUser, showToast } = useAuth();
  const [selectedPlan, setSelectedPlan] = useState<ReadingPlan | null>(null);
  const [savingDay, setSavingDay] = useState<number | null>(null);

  const plansProgress: Record<string, number[]> = user?.reading_plans || {};
  const streak = user?.streak_days || 0;

  const toggleDayDone = async (planId: string, dayNum: number) => {
    if (!user || savingDay !== null) return;
    setSavingDay(dayNum);

    const prevDays = Array.isArray(plansProgress[planId]) ? [...plansProgress[planId]] : [];
    const exists = prevDays.includes(dayNum);
    const nextDays = exists
      ? prevDays.filter((d) => d !== dayNum)
      : [...prevDays, dayNum].sort((a, b) => a - b);

    const nextPlans = { ...plansProgress, [planId]: nextDays };

    const { error } = await supabase
      .from("kefel_profiles")
      .update({ reading_plans: nextPlans })
      .eq("id", user.id);

    if (!error) {
      setUser((prev) => (prev ? { ...prev, reading_plans: nextPlans } : prev));
      if (!exists) showToast(`Dia ${dayNum} concluído!`);
    } else {
      showToast("Erro ao atualizar plano.", "error");
    }
    setSavingDay(null);
  };

  if (selectedPlan) {
    const doneDays = plansProgress[selectedPlan.id] || [];
    const pct = Math.round((doneDays.length / selectedPlan.days.length) * 100);

    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 pb-28 space-y-5">
        <button
          onClick={() => setSelectedPlan(null)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ChevronLeft size={16} /> Todos os planos
        </button>

        <div className={`rounded-[2rem] bg-gradient-to-br ${selectedPlan.accent} text-white p-6 shadow-xl`}>
          <span className="text-[11px] font-bold uppercase tracking-wider text-white/80">
            {selectedPlan.durationLabel}
          </span>
          <h2 className="font-heading text-2xl font-extrabold mt-1">{selectedPlan.title}</h2>
          <p className="text-xs text-white/85 mt-1 leading-relaxed">{selectedPlan.subtitle}</p>

          <div className="mt-5">
            <div className="flex items-center justify-between text-xs font-bold mb-1.5">
              <span>Progresso</span>
              <span>
                {doneDays.length}/{selectedPlan.days.length} dias ({pct}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-black/20 overflow-hidden">
              <div
                className="h-full bg-white rounded-full transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          {selectedPlan.days.map((d) => {
            const done = doneDays.includes(d.day);
            return (
              <div
                key={d.day}
                className={`card-premium rounded-2xl p-4 flex items-center justify-between gap-3 ${
                  done ? "ring-1 ring-emerald-500/30" : ""
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    disabled={savingDay === d.day}
                    onClick={() => toggleDayDone(selectedPlan.id, d.day)}
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                      done
                        ? "bg-emerald-500 text-white shadow-sm"
                        : "bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400 hover:bg-emerald-500/15 hover:text-emerald-600"
                    }`}
                    title={done ? "Desmarcar dia" : "Marcar dia como concluído"}
                  >
                    {done ? <CheckCircle2 size={18} /> : <span className="text-xs font-extrabold">{d.day}</span>}
                  </button>
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-bold truncate ${
                        done
                          ? "text-slate-400 line-through"
                          : "text-slate-900 dark:text-white"
                      }`}
                    >
                      Dia {d.day} · {d.bookName} {d.chapter}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{d.title}</p>
                  </div>
                </div>

                <button
                  onClick={() => onOpenChapter(d.bookId, d.chapter)}
                  className="px-3.5 py-2 rounded-xl btn-premium text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  <BookOpen size={13} /> Ler
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 pb-28 space-y-6">
      {/* Card de Ofensiva (Streak) */}
      <div className="hero-celestial rounded-[2rem] p-6 text-white flex items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <Flame size={13} /> Sua Ofensiva de Leitura
          </span>
          <div className="flex items-baseline gap-2 mt-1.5">
            <span className="font-heading text-4xl font-extrabold">{streak}</span>
            <span className="text-sm font-semibold text-blue-100">
              {streak === 1 ? "dia seguido" : "dias seguidos"}
            </span>
          </div>
          <p className="text-xs text-blue-100/80 mt-1">
            Leia um pouco todos os dias para manter sua chama acesa!
          </p>
        </div>
        <div className="w-16 h-16 rounded-3xl bg-amber-400/20 border border-amber-300/30 flex items-center justify-center shrink-0">
          <Flame size={34} className="text-amber-300" />
        </div>
      </div>

      {/* Lista de Planos */}
      <div className="space-y-3">
        <h2 className="font-heading text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Trophy size={17} className="text-amber-500" /> Planos Guiados
        </h2>

        <div className="grid grid-cols-1 gap-3.5">
          {READING_PLANS.map((plan) => {
            const done = (plansProgress[plan.id] || []).length;
            const pct = Math.round((done / plan.days.length) * 100);
            return (
              <button
                key={plan.id}
                onClick={() => setSelectedPlan(plan)}
                className="card-premium rounded-3xl p-5 text-left hover:scale-[1.01] transition-transform space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full bg-gradient-to-r ${plan.accent} text-white text-[10px] font-bold`}
                    >
                      {plan.durationLabel}
                    </span>
                    <h3 className="font-heading text-lg font-extrabold text-slate-900 dark:text-white mt-1.5">
                      {plan.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {plan.subtitle}
                    </p>
                  </div>
                  <ChevronRight size={18} className="text-slate-400 shrink-0 mt-1" />
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    <span>{done > 0 ? "Em andamento" : "Começar plano"}</span>
                    <span>
                      {done}/{plan.days.length} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${plan.accent}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
