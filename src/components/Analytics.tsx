import { useState, useEffect } from "react";
import { TrendingUp, TrendingDown, Users, AlertCircle, Loader2, MessageCircle } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

interface ChartPoint {
  label: string;
  celulas: number;
  cultos: number;
}

export function Analytics({ embedded = false }: { embedded?: boolean }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState<ChartPoint[]>([]);
  const [metrics, setMetrics] = useState({
    avgCelula: 0,
    avgCulto: 0,
    growthCelula: null as number | null,
    growthCulto: null as number | null,
    totalAtivos: 0,
    totalMembros: 0,
    inativos: [] as any[],
  });

  useEffect(() => {
    async function fetchData() {
      const today = new Date();
      const thirtyDaysAgo = new Date(today);
      thirtyDaysAgo.setDate(today.getDate() - 30);
      const sixtyDaysAgo = new Date(today);
      sixtyDaysAgo.setDate(today.getDate() - 60);

      const [profRes, celRes, relRes] = await Promise.all([
        supabase.from("kefel_profiles").select("id, nome, celula_id, telefone, role"),
        supabase.from("kefel_celulas").select("id, nome, lider:lider_id(nome)"),
        supabase
          .from("kefel_relatorios")
          .select("*")
          .gte("data", sixtyDaysAgo.toISOString().split("T")[0])
          .order("data", { ascending: true }),
      ]);

      const profiles = ((profRes.data || []) as any[]).filter(
        (p) => p.role !== "master" && Boolean(p.celula_id)
      );
      const cells = (celRes.data || []) as any[];
      const relatorios = (relRes.data || []) as any[];

      const last30 = relatorios.filter((r) => new Date(r.data) >= thirtyDaysAgo);
      const prev30 = relatorios.filter(
        (r) => new Date(r.data) < thirtyDaysAgo && new Date(r.data) >= sixtyDaysAgo
      );

      const calcGrowth = (curArr: any[], prevArr: any[]) => {
        const curSum = curArr.reduce((a, b) => a + (b.presentes || 0), 0);
        const prevSum = prevArr.reduce((a, b) => a + (b.presentes || 0), 0);
        const curAvg = curArr.length > 0 ? curSum / curArr.length : 0;
        const prevAvg = prevArr.length > 0 ? prevSum / prevArr.length : 0;
        if (prevAvg <= 0) return { avg: Math.round(curAvg), growth: null };
        return {
          avg: Math.round(curAvg),
          growth: ((curAvg - prevAvg) / prevAvg) * 100,
        };
      };

      const celStats = calcGrowth(
        last30.filter((r) => r.tipo === "celula"),
        prev30.filter((r) => r.tipo === "celula")
      );
      const culStats = calcGrowth(
        last30.filter((r) => r.tipo === "culto"),
        prev30.filter((r) => r.tipo === "culto")
      );

      // Agrupa últimas 6 semanas para o gráfico
      const weekBuckets: Record<string, { celulas: number; cultos: number }> = {};
      relatorios.forEach((r) => {
        const d = new Date(r.data + "T12:00:00");
        const weekStart = new Date(d);
        weekStart.setDate(d.getDate() - d.getDay());
        const key = weekStart.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
        if (!weekBuckets[key]) weekBuckets[key] = { celulas: 0, cultos: 0 };
        if (r.tipo === "celula") weekBuckets[key].celulas += r.presentes || 0;
        if (r.tipo === "culto") weekBuckets[key].cultos += r.presentes || 0;
      });
      setChartData(
        Object.entries(weekBuckets)
          .slice(-6)
          .map(([label, vals]) => ({ label, ...vals }))
      );

      // Radar de Ausentes (apenas membros vinculados a células, comparando nome normalizado)
      const nomesPresentes = new Set<string>();
      last30.forEach((r) => {
        if (Array.isArray(r.presentes_nomes)) {
          r.presentes_nomes.forEach((n: string) => nomesPresentes.add(n.trim().toLowerCase()));
        }
      });

      const inativos = profiles
        .filter((p) => !nomesPresentes.has((p.nome || "").trim().toLowerCase()))
        .map((p) => {
          const celula = cells.find((c) => c.id === p.celula_id);
          return {
            ...p,
            celula_nome: celula?.nome || "Sem Célula",
            lider_nome: celula?.lider?.nome || "Sem Líder",
          };
        });

      setMetrics({
        avgCelula: celStats.avg,
        avgCulto: culStats.avg,
        growthCelula: celStats.growth,
        growthCulto: culStats.growth,
        totalMembros: profiles.length,
        totalAtivos: Math.max(0, profiles.length - inativos.length),
        inativos,
      });

      setLoading(false);
    }

    if (user?.role === "master") fetchData();
  }, [user?.role]);

  if (user?.role !== "master") {
    return (
      <div className="p-10 text-center text-sm font-semibold text-slate-400">
        Acesso restrito ao Discipulador Master.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Loader2 className="animate-spin text-[#1B3B6B]" size={26} />
      </div>
    );
  }

  return (
    <div className={embedded ? "space-y-5" : "max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-5"}>
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Média por Célula (30d)
            </span>
            {metrics.growthCelula !== null &&
              (metrics.growthCelula >= 0 ? (
                <TrendingUp size={17} className="text-emerald-500" />
              ) : (
                <TrendingDown size={17} className="text-rose-500" />
              ))}
          </div>
          <p className="font-heading text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {metrics.avgCelula}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {metrics.growthCelula === null
              ? "Sem base anterior para comparar"
              : `${metrics.growthCelula >= 0 ? "+" : ""}${metrics.growthCelula.toFixed(1)}% vs 30d anteriores`}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Média no Culto (30d)
            </span>
            {metrics.growthCulto !== null &&
              (metrics.growthCulto >= 0 ? (
                <TrendingUp size={17} className="text-emerald-500" />
              ) : (
                <TrendingDown size={17} className="text-rose-500" />
              ))}
          </div>
          <p className="font-heading text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {metrics.avgCulto}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {metrics.growthCulto === null
              ? "Sem base anterior para comparar"
              : `${metrics.growthCulto >= 0 ? "+" : ""}${metrics.growthCulto.toFixed(1)}% vs 30d anteriores`}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Membros Ativos (30d)
            </span>
            <Users size={17} className="text-[#1B3B6B] dark:text-blue-400" />
          </div>
          <p className="font-heading text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
            {metrics.totalAtivos}
            <span className="text-base font-semibold text-slate-400">/{metrics.totalMembros}</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {metrics.totalMembros > 0
              ? `${Math.round((metrics.totalAtivos / metrics.totalMembros) * 100)}% com presença registrada`
              : "Sem membros vinculados"}
          </p>
        </div>
      </div>

      {/* Gráfico de Evolução Semanal */}
      <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-5 shadow-sm">
        <h3 className="font-heading text-base font-bold text-slate-900 dark:text-white mb-1">
          Evolução de Presença (Últimas Semanas)
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
          Soma semanal de presenças registradas em Células e Cultos
        </p>

        {chartData.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">
            Envie relatórios para visualizar o gráfico de evolução.
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "none",
                    backgroundColor: "#0F172A",
                    color: "#fff",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="celulas" name="Células" fill="#1B3B6B" radius={[6, 6, 0, 0]} />
                <Bar dataKey="cultos" name="Cultos" fill="#3B82F6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Radar de Cuidado Pastoral */}
      <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
            <AlertCircle size={20} />
          </div>
          <div>
            <h3 className="font-heading text-base font-bold text-slate-900 dark:text-white">
              Radar de Cuidado Pastoral ({metrics.inativos.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Membros de células sem presença registrada nos últimos 30 dias
            </p>
          </div>
        </div>

        {metrics.inativos.length === 0 ? (
          <p className="text-sm text-emerald-600 dark:text-emerald-400 font-semibold text-center py-6">
            Todos os membros de célula tiveram presença recente!
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {metrics.inativos.map((m) => {
              const cleanPhone = (m.telefone || "").replace(/\D/g, "");
              return (
                <div
                  key={m.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/60 dark:border-white/5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {m.nome}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {m.celula_nome} · Líder: {m.lider_nome.split(" ")[0]}
                    </p>
                  </div>
                  {cleanPhone ? (
                    <a
                      href={`https://wa.me/55${cleanPhone}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 hover:bg-emerald-100"
                    >
                      <MessageCircle size={13} /> Chamar
                    </a>
                  ) : (
                    <span className="text-[11px] text-slate-400 shrink-0">Sem WhatsApp</span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
