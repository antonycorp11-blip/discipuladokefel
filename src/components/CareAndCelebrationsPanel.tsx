import { useState, useEffect, useCallback } from "react";
import { Cake, Droplets, MessageCircle, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

interface CarePerson {
  key: string;
  source: "profile" | "invite";
  id: string;
  nome: string;
  telefone?: string | null;
  data_nascimento?: string | null;
  batizado: boolean;
  celula_id?: string | null;
  celula_nome: string;
}

function getBirthdayMeta(dateStr?: string | null) {
  if (!dateStr) return null;
  const parts = dateStr.split("-");
  if (parts.length !== 3) return null;
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);
  const now = new Date();
  const todayMonth = now.getMonth() + 1;
  const todayDay = now.getDate();

  const nextBday = new Date(now.getFullYear(), month - 1, day);
  nextBday.setHours(0, 0, 0, 0);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (nextBday < todayStart) {
    nextBday.setFullYear(now.getFullYear() + 1);
  }
  const diffDays = Math.round((nextBday.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24));
  return {
    day,
    month,
    isToday: month === todayMonth && day === todayDay,
    isThisMonth: month === todayMonth,
    diffDays,
    label: `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}`,
  };
}

export function CareAndCelebrationsPanel() {
  const { user, showToast } = useAuth();
  const isMaster = user?.role === "master";

  const [people, setPeople] = useState<CarePerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [profRes, invRes, celRes] = await Promise.all([
      supabase
        .from("kefel_profiles")
        .select("id, nome, telefone, data_nascimento, batizado, celula_id, role"),
      supabase
        .from("kefel_membros_convites")
        .select("id, nome, data_nascimento, batizado, celula_id, claimed_by")
        .is("claimed_by", null),
      supabase.from("kefel_celulas").select("id, nome, lider_id"),
    ]);

    const celulas = (celRes.data || []) as any[];
    const cellMap = new Map(celulas.map((c) => [c.id, c.nome]));
    const allowedCellIds = isMaster
      ? null
      : new Set(
          celulas
            .filter((c) => c.lider_id === user?.id || c.id === user?.celula_id)
            .map((c) => c.id)
        );

    const merged: CarePerson[] = [];

    ((profRes.data || []) as any[]).forEach((p) => {
      if (p.role === "master") return;
      if (allowedCellIds && (!p.celula_id || !allowedCellIds.has(p.celula_id))) return;
      merged.push({
        key: `prof_${p.id}`,
        source: "profile",
        id: p.id,
        nome: p.nome,
        telefone: p.telefone,
        data_nascimento: p.data_nascimento,
        batizado: Boolean(p.batizado),
        celula_id: p.celula_id,
        celula_nome: cellMap.get(p.celula_id) || "Sem célula",
      });
    });

    ((invRes.data || []) as any[]).forEach((m) => {
      if (allowedCellIds && !allowedCellIds.has(m.celula_id)) return;
      merged.push({
        key: `inv_${m.id}`,
        source: "invite",
        id: m.id,
        nome: m.nome,
        telefone: null,
        data_nascimento: m.data_nascimento,
        batizado: Boolean(m.batizado),
        celula_id: m.celula_id,
        celula_nome: cellMap.get(m.celula_id) || "Sem célula",
      });
    });

    setPeople(merged);
    setLoading(false);
  }, [isMaster, user?.id, user?.celula_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleMarkBaptized = async (person: CarePerson) => {
    setBusyKey(person.key);
    const table = person.source === "profile" ? "kefel_profiles" : "kefel_membros_convites";
    const { error } = await supabase.from(table).update({ batizado: true }).eq("id", person.id);
    if (!error) {
      setPeople((prev) =>
        prev.map((p) => (p.key === person.key ? { ...p, batizado: true } : p))
      );
      showToast(`${person.nome} marcado(a) como batizado(a)! 🙌`);
    } else {
      showToast("Erro ao atualizar status de batismo.", "error");
    }
    setBusyKey(null);
  };

  if (loading) {
    return (
      <div className="py-12 flex justify-center">
        <Loader2 className="animate-spin text-[#1B3B6B]" />
      </div>
    );
  }

  const upcomingBirthdays = people
    .map((p) => ({ person: p, bday: getBirthdayMeta(p.data_nascimento) }))
    .filter((x) => x.bday !== null && (x.bday.isThisMonth || x.bday.diffDays <= 14))
    .sort((a, b) => (a.bday?.diffDays ?? 999) - (b.bday?.diffDays ?? 999));

  const notBaptized = people
    .filter((p) => !p.batizado)
    .sort((a, b) => a.nome.localeCompare(b.nome));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Aniversariantes */}
      <section className="card-premium rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl btn-gold flex items-center justify-center shrink-0">
            <Cake size={19} />
          </div>
          <div>
            <h2 className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
              Aniversariantes ({upcomingBirthdays.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Deste mês e próximos 14 dias
            </p>
          </div>
        </div>

        {upcomingBirthdays.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-8">
            Nenhum aniversariante cadastrado para este mês.
          </p>
        ) : (
          <div className="space-y-2.5">
            {upcomingBirthdays.map(({ person, bday }) => {
              const phone = (person.telefone || "").replace(/\D/g, "");
              const congratsMsg = `Feliz aniversário, ${person.nome.split(" ")[0]}! 🎉🙌 Que Deus abençoe grandemente a sua vida neste novo ciclo! Um abraço da família Kefel!`;
              return (
                <div
                  key={person.key}
                  className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                    bday?.isToday
                      ? "bg-amber-500/12 border-amber-400/50"
                      : "bg-slate-50/90 dark:bg-white/5 border-slate-200/70 dark:border-white/5"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {person.nome}
                      </p>
                      {bday?.isToday && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-extrabold shrink-0">
                          <Sparkles size={10} /> Hoje!
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {bday?.label} · {person.celula_nome}
                    </p>
                  </div>

                  {phone ? (
                    <a
                      href={`https://wa.me/55${phone}?text=${encodeURIComponent(congratsMsg)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                    >
                      <MessageCircle size={13} /> Parabéns
                    </a>
                  ) : (
                    <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 shrink-0">
                      {bday?.label}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Ainda Não Batizados */}
      <section className="card-premium rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl btn-premium flex items-center justify-center shrink-0">
            <Droplets size={19} />
          </div>
          <div>
            <h2 className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
              Acompanhamento de Batismo ({notBaptized.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Membros ainda não batizados para convidar ao próximo batismo
            </p>
          </div>
        </div>

        {notBaptized.length === 0 ? (
          <p className="text-sm text-emerald-600 dark:text-emerald-400 font-semibold text-center py-8">
            Todos os membros cadastrados já são batizados!
          </p>
        ) : (
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {notBaptized.map((person) => {
              const phone = (person.telefone || "").replace(/\D/g, "");
              const inviteMsg = `Olá, ${person.nome.split(" ")[0]}! Tudo bem? 🙌 Estamos preparando o próximo Batismo da igreja e queremos muito conversar com você sobre dar esse passo especial de fé!`;
              return (
                <div
                  key={person.key}
                  className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-white/5 border border-slate-200/70 dark:border-white/5 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {person.nome}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {person.celula_nome}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {phone && (
                      <a
                        href={`https://wa.me/55${phone}?text=${encodeURIComponent(inviteMsg)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25"
                        title="Convidar no WhatsApp"
                      >
                        <MessageCircle size={15} />
                      </a>
                    )}
                    <button
                      disabled={busyKey === person.key}
                      onClick={() => handleMarkBaptized(person)}
                      className="px-2.5 py-1.5 rounded-xl bg-sky-500/15 text-sky-700 dark:text-sky-300 hover:bg-sky-500/25 text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      {busyKey === person.key ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <CheckCircle2 size={12} />
                      )}
                      <span>Batizou</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
