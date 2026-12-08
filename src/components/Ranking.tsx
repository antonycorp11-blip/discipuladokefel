import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Trophy,
  Crown,
  Loader2,
  Clock,
  Award,
  Users,
  BookOpen,
  RefreshCw,
  ChevronRight,
} from "lucide-react";
import { motion } from "motion/react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

type PeriodFilter = "semana" | "mes" | "geral";
type ModeFilter = "individual" | "celulas";

interface RankUser {
  id: string;
  nome: string;
  avatar_url?: string | null;
  celula_nome?: string;
  tempo_segundos: number;
  cultos_presenca: number;
}

interface RankCell {
  id: string;
  nome: string;
  imagem_url?: string | null;
  tempoTotal: number;
  leitoresAtivos: number;
}

function getPeriodStartISO(period: PeriodFilter): string | null {
  const now = new Date();
  if (period === "semana") {
    const sunday = new Date(now);
    sunday.setDate(now.getDate() - now.getDay());
    sunday.setHours(0, 0, 0, 0);
    return sunday.toISOString();
  }
  if (period === "mes") {
    const first = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    return first.toISOString();
  }
  return null;
}

function formatTime(seconds: number) {
  if (!seconds) return "0m";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function Ranking() {
  const { user } = useAuth();
  const [period, setPeriod] = useState<PeriodFilter>("semana");
  const [mode, setMode] = useState<ModeFilter>("individual");
  const [individualRanking, setIndividualRanking] = useState<RankUser[]>([]);
  const [cellRanking, setCellRanking] = useState<RankCell[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const fetchRanking = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);

      const startIso = getPeriodStartISO(period);

      const logsQuery = startIso
        ? supabase.from("kefel_leitura_logs").select("user_id, tempo_segundos").gte("created_at", startIso)
        : null;

      const [logsRes, profilesRes, cellsRes] = await Promise.all([
        logsQuery ?? Promise.resolve({ data: null, error: null }),
        supabase
          .from("kefel_profiles")
          .select("id, nome, avatar_url, celula_id, cultos_presenca, tempo_leitura_total"),
        supabase.from("kefel_celulas").select("id, nome, imagem_url"),
      ]);

      const profiles = (profilesRes.data || []) as any[];
      const celulas = (cellsRes.data || []) as any[];
      const cellNameMap = new Map(celulas.map((c) => [c.id, c.nome]));

      const userTimes: Record<string, number> = {};
      if (period === "geral") {
        profiles.forEach((p) => {
          userTimes[p.id] = Number(p.tempo_leitura_total || 0);
        });
      } else {
        ((logsRes.data as any[]) || []).forEach((log) => {
          userTimes[log.user_id] = (userTimes[log.user_id] || 0) + Number(log.tempo_segundos || 0);
        });
      }

      const individualStats: RankUser[] = profiles
        .map((p) => ({
          id: p.id,
          nome: p.nome || "Membro",
          avatar_url: p.avatar_url,
          celula_nome: p.celula_id ? cellNameMap.get(p.celula_id) : undefined,
          tempo_segundos: userTimes[p.id] || 0,
          cultos_presenca: p.cultos_presenca || 0,
        }))
        .filter((p) => p.tempo_segundos > 0)
        .sort((a, b) => b.tempo_segundos - a.tempo_segundos);

      const cellMap: Record<string, { tempo: number; leitores: number }> = {};
      profiles.forEach((p) => {
        if (!p.celula_id) return;
        const t = userTimes[p.id] || 0;
        if (t > 0) {
          if (!cellMap[p.celula_id]) cellMap[p.celula_id] = { tempo: 0, leitores: 0 };
          cellMap[p.celula_id].tempo += t;
          cellMap[p.celula_id].leitores += 1;
        }
      });

      const cellStats: RankCell[] = celulas
        .map((c) => ({
          id: c.id,
          nome: c.nome,
          imagem_url: c.imagem_url,
          tempoTotal: cellMap[c.id]?.tempo || 0,
          leitoresAtivos: cellMap[c.id]?.leitores || 0,
        }))
        .sort((a, b) => b.tempoTotal - a.tempoTotal);

      setIndividualRanking(individualStats.slice(0, 50));
      setCellRanking(cellStats);
      setLastUpdated(new Date());
      setLoading(false);
      setRefreshing(false);
    },
    [period]
  );

  useEffect(() => {
    fetchRanking();
  }, [fetchRanking]);

  // Supabase Realtime + polling suave de backup (15s) para atualização em tempo real
  useEffect(() => {
    const channel = supabase
      .channel(`ranking-live-${period}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "kefel_leitura_logs" },
        () => fetchRanking(true)
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "kefel_profiles" },
        () => fetchRanking(true)
      )
      .subscribe();

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") fetchRanking(true);
    }, 15000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(timer);
    };
  }, [fetchRanking, period]);

  const myIndex = individualRanking.findIndex((r) => r.id === user?.id);
  const myRank = myIndex >= 0 ? myIndex + 1 : null;
  const myEntry = myIndex >= 0 ? individualRanking[myIndex] : null;
  const aheadEntry = myIndex > 0 ? individualRanking[myIndex - 1] : null;
  const top3 = individualRanking.slice(0, 3);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Ranking de Leitura
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Ao vivo
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Atualizado automaticamente · última sync às{" "}
            {lastUpdated.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </p>
        </div>

        <button
          onClick={() => fetchRanking(true)}
          disabled={refreshing}
          aria-label="Atualizar ranking"
          className="p-2.5 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
        >
          <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
        </button>
      </div>

      {/* Sua Posição Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#1B3B6B] to-[#264F8C] text-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-blue-200 font-medium">Sua posição ({period})</p>
          <div className="flex items-baseline gap-2.5 mt-1">
            <span className="font-heading text-2xl font-extrabold">
              {myRank ? `#${myRank}` : "Sem registro"}
            </span>
            <span className="text-sm font-semibold text-blue-100">
              {myEntry ? formatTime(myEntry.tempo_segundos) : "Comece a ler hoje"}
            </span>
          </div>
          {aheadEntry && myEntry && (
            <p className="text-xs text-blue-200 mt-1">
              Faltam {formatTime(Math.max(1, aheadEntry.tempo_segundos - myEntry.tempo_segundos))} para passar{" "}
              <strong className="text-white">{aheadEntry.nome.split(" ")[0]}</strong>!
            </p>
          )}
        </div>

        <Link
          to="/biblia"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#1B3B6B] font-bold text-xs shadow-sm hover:bg-blue-50 active:scale-95 transition-all shrink-0"
        >
          <BookOpen size={15} />
          <span>Ler Bíblia Agora</span>
        </Link>
      </div>

      {/* Controles: Período + Modo */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="grid grid-cols-3 p-1 rounded-xl bg-slate-200/70 dark:bg-white/5 flex-1">
          {(
            [
              { id: "semana", label: "Semana" },
              { id: "mes", label: "Mês" },
              { id: "geral", label: "Geral" },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id)}
              className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                period === p.id
                  ? "bg-white dark:bg-[#1B3B6B] text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-200/70 dark:bg-white/5 sm:w-52">
          {(
            [
              { id: "individual", label: "Individual" },
              { id: "celulas", label: "Células" },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                mode === m.id
                  ? "bg-white dark:bg-[#1B3B6B] text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="animate-spin text-[#1B3B6B] dark:text-blue-400" size={28} />
        </div>
      ) : mode === "individual" ? (
        individualRanking.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-12 text-center space-y-3">
            <Trophy size={36} className="mx-auto text-slate-300 dark:text-slate-600" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Nenhuma leitura registrada neste período.
            </p>
            <Link
              to="/biblia"
              className="inline-block text-xs font-semibold text-[#1B3B6B] dark:text-blue-400 hover:underline"
            >
              Abrir a Bíblia e inaugurar o ranking
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Pódio Top 3 */}
            {top3.length > 0 && (
              <div className="grid grid-cols-3 gap-3 items-end pt-2">
                {[top3[1], top3[0], top3[2]].map((entry, slot) => {
                  if (!entry) return <div key={`empty-${slot}`} />;
                  const pos = slot === 1 ? 1 : slot === 0 ? 2 : 3;
                  const isFirst = pos === 1;
                  return (
                    <Link
                      key={entry.id}
                      to={`/perfil/${entry.id}`}
                      className={`rounded-2xl bg-white dark:bg-[#111827] border p-3.5 sm:p-4 flex flex-col items-center text-center shadow-sm transition-transform hover:-translate-y-0.5 ${
                        isFirst
                          ? "border-amber-300 dark:border-amber-500/40 ring-2 ring-amber-400/20 py-5"
                          : "border-slate-200/80 dark:border-white/10"
                      }`}
                    >
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold mb-2 ${
                          pos === 1
                            ? "bg-amber-400 text-amber-950"
                            : pos === 2
                            ? "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
                            : "bg-orange-200 dark:bg-orange-900/50 text-orange-800 dark:text-orange-200"
                        }`}
                      >
                        {isFirst ? <Crown size={14} /> : `${pos}º`}
                      </div>
                      <div
                        className={`${
                          isFirst ? "w-14 h-14" : "w-11 h-11"
                        } rounded-full bg-[#1B3B6B] text-white flex items-center justify-center font-bold overflow-hidden mb-2`}
                      >
                        {entry.avatar_url ? (
                          <img src={entry.avatar_url} alt={entry.nome} className="w-full h-full object-cover" />
                        ) : (
                          entry.nome.charAt(0).toUpperCase()
                        )}
                      </div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate w-full">
                        {entry.nome.split(" ")[0]}
                      </p>
                      <p className="text-xs font-extrabold text-[#1B3B6B] dark:text-blue-400 mt-1 tabular-nums">
                        {formatTime(entry.tempo_segundos)}
                      </p>
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Lista Completa */}
            <div className="space-y-2">
              {individualRanking.map((entry, idx) => {
                const isMe = entry.id === user?.id;
                return (
                  <motion.div layout key={entry.id}>
                    <Link
                      to={`/perfil/${entry.id}`}
                      className={`flex items-center gap-3.5 p-3.5 rounded-2xl border transition-colors ${
                        isMe
                          ? "bg-blue-50/70 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/30"
                          : "bg-white dark:bg-[#111827] border-slate-200/80 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20"
                      }`}
                    >
                      <span className="w-7 text-center text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">
                        {idx + 1}º
                      </span>

                      <div className="w-10 h-10 rounded-full bg-[#1B3B6B] text-white flex items-center justify-center text-sm font-bold overflow-hidden shrink-0">
                        {entry.avatar_url ? (
                          <img src={entry.avatar_url} alt={entry.nome} className="w-full h-full object-cover" />
                        ) : (
                          entry.nome.charAt(0).toUpperCase()
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {entry.nome}
                          </p>
                          {isMe && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#1B3B6B] text-white">
                              Você
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {entry.celula_nome && <span className="truncate">{entry.celula_nome}</span>}
                          {entry.cultos_presenca > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-semibold shrink-0">
                              <Award size={11} /> {entry.cultos_presenca}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0 flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1B3B6B] dark:text-blue-400 tabular-nums">
                          <Clock size={12} /> {formatTime(entry.tempo_segundos)}
                        </span>
                        <ChevronRight size={15} className="text-slate-300 dark:text-slate-600" />
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )
      ) : (
        /* Ranking por Células */
        <div className="space-y-2.5">
          {cellRanking.map((cell, idx) => (
            <motion.div
              layout
              key={cell.id}
              className="flex items-center gap-3.5 p-4 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 shadow-sm"
            >
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                  idx === 0
                    ? "bg-amber-400 text-amber-950"
                    : idx === 1
                    ? "bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200"
                    : idx === 2
                    ? "bg-orange-200 dark:bg-orange-900/50 text-orange-900 dark:text-orange-200"
                    : "bg-slate-100 dark:bg-white/5 text-slate-500"
                }`}
              >
                {idx + 1}º
              </span>

              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/5 overflow-hidden flex items-center justify-center shrink-0">
                {cell.imagem_url ? (
                  <img src={cell.imagem_url} alt={cell.nome} className="w-full h-full object-cover" />
                ) : (
                  <Users size={18} className="text-slate-400" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{cell.nome}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {cell.leitoresAtivos} {cell.leitoresAtivos === 1 ? "leitor ativo" : "leitores ativos"}
                </p>
              </div>

              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1B3B6B] dark:text-blue-400 tabular-nums shrink-0">
                <Clock size={12} /> {formatTime(cell.tempoTotal)}
              </span>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
