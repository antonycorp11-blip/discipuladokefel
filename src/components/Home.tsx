import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  BookOpen,
  Calendar,
  Award,
  Trophy,
  HeartHandshake,
  Share2,
  Heart,
  ChevronRight,
  MapPin,
  Clock,
  CheckCircle2,
  Loader2,
  Sparkles,
  Crown,
  X,
  QrCode,
  AlertCircle,
  Copy,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useAuth } from "@/context/AuthContext";
import { supabase, type KefelEvento, type KefelOracao } from "@/lib/supabase";
import { findBookByIdOrName, getDailyVerse, TOTAL_BIBLE_CHAPTERS } from "@/data/bible";

interface MiniRankItem {
  id: string;
  nome: string;
  avatar_url?: string | null;
  segundos: number;
}

function getSundayStartISO() {
  const now = new Date();
  const sunday = new Date(now);
  sunday.setDate(now.getDate() - now.getDay());
  sunday.setHours(0, 0, 0, 0);
  return sunday.toISOString();
}

function formatDuration(secs: number) {
  if (!secs) return "0 min";
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m} min`;
  return `${secs}s`;
}

export function Home() {
  const { user, showToast, setUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const dailyVerse = getDailyVerse();

  const [upcomingEvents, setUpcomingEvents] = useState<KefelEvento[]>([]);
  const [inscribedIds, setInscribedIds] = useState<string[]>([]);
  const [recentPrayers, setRecentPrayers] = useState<KefelOracao[]>([]);
  const [topReaders, setTopReaders] = useState<MiniRankItem[]>([]);
  const [myWeeklySecs, setMyWeeklySecs] = useState(0);
  const [myRankPos, setMyRankPos] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedEvent, setSelectedEvent] = useState<KefelEvento | null>(null);
  const [subscribing, setSubscribing] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [canClaimCulto, setCanClaimCulto] = useState(false);
  const [dailyFavorited, setDailyFavorited] = useState(false);

  // Janela real do selo de culto: Domingo >= 18h até Segunda 23h59
  useEffect(() => {
    if (!user) return;
    const now = new Date();
    const day = now.getDay();
    const hours = now.getHours();
    const isWindow = (day === 0 && hours >= 18) || day === 1;

    if (!isWindow) {
      setCanClaimCulto(false);
      return;
    }
    if (!user.last_culto_claim) {
      setCanClaimCulto(true);
      return;
    }

    const lastClaim = new Date(user.last_culto_claim);
    const sundayWindowStart = new Date(now);
    sundayWindowStart.setDate(now.getDate() - day);
    sundayWindowStart.setHours(18, 0, 0, 0);
    setCanClaimCulto(lastClaim < sundayWindowStart);
  }, [user]);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const nowIso = new Date().toISOString();
    const sundayIso = getSundayStartISO();

    const [eventsRes, inscRes, prayersRes, logsRes, profilesRes] = await Promise.all([
      supabase
        .from("kefel_eventos")
        .select("*")
        .gte("data_hora", nowIso)
        .order("data_hora", { ascending: true })
        .limit(3),
      supabase.from("kefel_eventos_inscritos").select("evento_id").eq("user_id", user.id),
      supabase
        .from("kefel_oracao")
        .select("id, user_id, texto, created_at")
        .order("created_at", { ascending: false })
        .limit(3),
      supabase
        .from("kefel_leitura_logs")
        .select("user_id, tempo_segundos")
        .gte("created_at", sundayIso),
      supabase.from("kefel_profiles").select("id, nome, avatar_url, tempo_leitura_total"),
    ]);

    setUpcomingEvents((eventsRes.data || []) as KefelEvento[]);
    setInscribedIds((inscRes.data || []).map((i: any) => i.evento_id));

    const profiles = (profilesRes.data || []) as Array<{
      id: string;
      nome: string;
      avatar_url?: string | null;
      tempo_leitura_total?: number;
    }>;
    const profileMap = new Map(profiles.map((p) => [p.id, p]));

    setRecentPrayers(
      (prayersRes.data || []).map((o: any) => ({
        ...o,
        profile: profileMap.get(o.user_id) || { nome: "Membro", avatar_url: null },
      }))
    );

    const weeklyTotals: Record<string, number> = {};
    (logsRes.data || []).forEach((l: any) => {
      weeklyTotals[l.user_id] = (weeklyTotals[l.user_id] || 0) + Number(l.tempo_segundos || 0);
    });

    const sorted: MiniRankItem[] = Object.entries(weeklyTotals)
      .filter(([, s]) => s > 0)
      .map(([uid, segundos]) => {
        const p = profileMap.get(uid);
        return {
          id: uid,
          nome: p?.nome || "Membro",
          avatar_url: p?.avatar_url,
          segundos,
        };
      })
      .sort((a, b) => b.segundos - a.segundos);

    setTopReaders(sorted.slice(0, 3));
    setMyWeeklySecs(weeklyTotals[user.id] || 0);
    const idx = sorted.findIndex((r) => r.id === user.id);
    setMyRankPos(idx >= 0 ? idx + 1 : null);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const channel = supabase
      .channel("home-live-ranking")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "kefel_leitura_logs" }, () => {
        loadDashboard();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadDashboard]);

  useEffect(() => {
    const eventId = searchParams.get("evento");
    if (!eventId) return;
    const found = upcomingEvents.find((e) => e.id === eventId);
    if (found) {
      setSelectedEvent(found);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, upcomingEvents, setSearchParams]);

  const handleClaimCulto = async () => {
    if (!user || claiming) return;
    setClaiming(true);
    const newCount = (user.cultos_presenca || 0) + 1;
    const nowIso = new Date().toISOString();
    const badges = Array.isArray(user.badges) ? [...user.badges] : [];
    if (!badges.includes("culto")) badges.push("culto");

    const { error } = await supabase
      .from("kefel_profiles")
      .update({ cultos_presenca: newCount, last_culto_claim: nowIso, badges })
      .eq("id", user.id);

    if (!error) {
      setCanClaimCulto(false);
      setUser({ ...user, cultos_presenca: newCount, last_culto_claim: nowIso, badges });
      showToast("Selo de presença no culto resgatado!");
    } else {
      showToast("Não foi possível resgatar o selo.", "error");
    }
    setClaiming(false);
  };

  const handleFavoriteDailyVerse = async () => {
    if (!user || dailyFavorited) return;
    const bookPart = dailyVerse.ref.replace(/\s+\d+:.+$/, "");
    const refPart = dailyVerse.ref.match(/(\d+):(\d+)/);
    const cap = refPart ? parseInt(refPart[1], 10) : dailyVerse.chapter;
    const ver = refPart ? parseInt(refPart[2], 10) : 1;

    const { error } = await supabase.from("kefel_favoritos").insert({
      user_id: user.id,
      livro: bookPart,
      capitulo: cap,
      versiculo: ver,
      texto: dailyVerse.text,
    });
    if (!error) {
      setDailyFavorited(true);
      showToast("Versículo salvo nos favoritos!");
    }
  };

  const handleShareDailyVerse = () => {
    const msg = `Versículo do Dia:\n\n"${dailyVerse.text}"\n— ${dailyVerse.ref}\n\nKefel Discipulado`;
    if (navigator.share) navigator.share({ text: msg }).catch(() => {});
    else {
      navigator.clipboard.writeText(msg);
      showToast("Versículo copiado!", "info");
    }
  };

  const handleInscribe = async () => {
    if (!user || !selectedEvent || subscribing) return;
    setSubscribing(true);
    const { error } = await supabase.from("kefel_eventos_inscritos").insert({
      evento_id: selectedEvent.id,
      user_id: user.id,
    });
    if (!error) {
      setInscribedIds((prev) => [...prev, selectedEvent.id]);
      showToast("Inscrição confirmada!");
      setSelectedEvent(null);
    } else {
      showToast("Erro ao confirmar inscrição.", "error");
    }
    setSubscribing(false);
  };

  const greeting = (() => {
    const h = new Date().getHours();
    if (h >= 5 && h < 12) return "Bom dia";
    if (h >= 12 && h < 18) return "Boa tarde";
    return "Boa noite";
  })();

  const lastReading = user?.last_bible_reading;
  const lastBook = lastReading ? findBookByIdOrName(lastReading.bookId) : findBookByIdOrName("1");
  const lastChapter = lastReading?.chapter || 1;
  const completedCount = user?.bible_progress?.length || 0;
  const biblePct = Math.min(Math.round((completedCount / TOTAL_BIBLE_CHAPTERS) * 1000) / 10, 100);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-10 space-y-6">
      {/* Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-600 dark:text-amber-400">
            Comunidade Kefel
          </p>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5">
            {greeting}, {user?.nome?.split(" ")[0] || "Irmão(ã)"}
          </h1>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Link
            to="/ranking"
            className="card-premium inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold text-slate-800 dark:text-slate-100 hover:scale-[1.02] transition-transform"
          >
            <Trophy size={15} className="text-amber-500" />
            <span>{myRankPos ? `#${myRankPos} na semana` : "Ranking ao vivo"}</span>
            <span className="text-slate-400 font-semibold">· {formatDuration(myWeeklySecs)}</span>
          </Link>

          <Link
            to="/perfil"
            className="card-premium inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold text-slate-800 dark:text-slate-100 hover:scale-[1.02] transition-transform"
          >
            <Award size={15} className="text-[#1B3B6B] dark:text-blue-400" />
            <span>{user?.cultos_presenca || 0} cultos</span>
          </Link>
        </div>
      </div>

      {/* Banner Dourado de Selo do Culto */}
      <AnimatePresence>
        {canClaimCulto && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="rounded-3xl btn-gold p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden"
          >
            <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-white/25 blur-2xl pointer-events-none" />
            <div className="flex items-center gap-4 relative z-10">
              <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/30">
                <Sparkles size={24} />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-100">
                  Culto Dominical
                </p>
                <h2 className="font-heading text-lg font-extrabold leading-snug">
                  Resgate seu selo de presença!
                </h2>
                <p className="text-xs text-amber-50/90 mt-0.5">
                  Disponível de domingo às 18h até segunda-feira às 23h59.
                </p>
              </div>
            </div>
            <button
              onClick={handleClaimCulto}
              disabled={claiming}
              className="relative z-10 px-6 py-3 rounded-2xl bg-white text-amber-700 font-extrabold text-xs shadow-lg hover:bg-amber-50 active:scale-95 transition-all shrink-0"
            >
              {claiming ? <Loader2 size={16} className="animate-spin mx-auto" /> : "Resgatar Selo"}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Grid: Hero Versículo + Continuar Leitura & Live Top 3 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Hero Celestial — Versículo do Dia */}
        <div className="lg:col-span-7 hero-celestial rounded-[2rem] text-white p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden min-h-[290px]">
          <div className="relative z-10">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-amber-200 text-[11px] font-bold tracking-wide backdrop-blur-md">
              <Sparkles size={12} /> Versículo do Dia
            </span>

            <p className="font-editorial italic text-2xl sm:text-[28px] leading-[1.35] mt-6 text-white">
              “{dailyVerse.text}”
            </p>
            <p className="text-sm font-bold text-amber-300/95 mt-4 tracking-wide">
              {dailyVerse.ref}
            </p>
          </div>

          <div className="relative z-10 flex items-center justify-between gap-3 mt-8 pt-5 border-t border-white/15">
            <button
              onClick={() =>
                navigate(`/biblia?book=${dailyVerse.bookId}&chapter=${dailyVerse.chapter}`)
              }
              className="inline-flex items-center gap-2 text-xs font-bold text-slate-950 bg-white hover:bg-amber-50 px-4 py-2.5 rounded-2xl shadow-lg transition-all active:scale-95"
            >
              <BookOpen size={14} /> Ler capítulo <ChevronRight size={14} />
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={handleFavoriteDailyVerse}
                aria-label="Favoritar versículo"
                className={`p-2.5 rounded-xl border transition-colors ${
                  dailyFavorited
                    ? "bg-rose-500/25 border-rose-400/40 text-rose-200"
                    : "bg-white/10 border-white/15 hover:bg-white/20 text-white"
                }`}
              >
                <Heart size={16} className={dailyFavorited ? "fill-rose-400 text-rose-400" : ""} />
              </button>
              <button
                onClick={handleShareDailyVerse}
                aria-label="Compartilhar versículo"
                className="p-2.5 rounded-xl bg-white/10 border border-white/15 hover:bg-white/20 text-white transition-colors"
              >
                <Share2 size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Coluna Direita */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Continuar Leitura */}
          <Link
            to="/biblia"
            className="card-premium rounded-[1.75rem] p-5 sm:p-6 hover:scale-[1.01] transition-transform group"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Continuar Leitura
                </p>
                <h3 className="font-heading text-xl font-extrabold text-slate-900 dark:text-white mt-1">
                  {lastBook.nome} {lastChapter}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  ARA · NTLH · A Mensagem
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl btn-premium flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <BookOpen size={20} />
              </div>
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span>Progresso na Bíblia</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  {completedCount} cap. ({biblePct}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#1B3B6B] via-blue-500 to-amber-400 transition-all duration-700"
                  style={{ width: `${Math.max(biblePct, completedCount > 0 ? 3 : 0)}%` }}
                />
              </div>
            </div>
          </Link>

          {/* Ranking ao Vivo */}
          <div className="card-premium rounded-[1.75rem] p-5 sm:p-6 flex-1 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                </span>
                <h3 className="font-heading text-sm font-extrabold text-slate-900 dark:text-white">
                  Ranking · Ao Vivo
                </h3>
              </div>
              <Link
                to="/ranking"
                className="text-xs font-bold text-[#1B3B6B] dark:text-blue-400 hover:underline"
              >
                Ver completo
              </Link>
            </div>

            {loading ? (
              <div className="flex-1 flex items-center justify-center py-4">
                <Loader2 size={20} className="animate-spin text-slate-400" />
              </div>
            ) : topReaders.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Nenhuma leitura registrada nesta semana ainda.
                </p>
                <Link
                  to="/biblia"
                  className="mt-2 text-xs font-bold text-[#1B3B6B] dark:text-blue-400 hover:underline"
                >
                  Abrir Bíblia e começar agora
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {topReaders.map((r, idx) => (
                  <Link
                    key={r.id}
                    to={`/perfil/${r.id}`}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-slate-100/70 dark:bg-white/5 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 shadow-sm ${
                          idx === 0
                            ? "bg-gradient-to-br from-amber-300 to-amber-500 text-amber-950"
                            : idx === 1
                            ? "bg-slate-300 text-slate-800"
                            : "bg-orange-300 text-orange-950"
                        }`}
                      >
                        {idx === 0 ? <Crown size={13} /> : idx + 1}
                      </span>
                      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#1B3B6B] to-blue-600 text-white flex items-center justify-center text-xs font-bold overflow-hidden shrink-0">
                        {r.avatar_url ? (
                          <img src={r.avatar_url} alt={r.nome} className="w-full h-full object-cover" />
                        ) : (
                          r.nome.charAt(0).toUpperCase()
                        )}
                      </div>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {r.nome}
                      </span>
                    </div>
                    <span className="text-xs font-extrabold text-[#1B3B6B] dark:text-blue-400 shrink-0 tabular-nums">
                      {formatDuration(r.segundos)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Grid: Eventos + Oração */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="card-premium rounded-[1.75rem] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-[#1B3B6B] dark:text-blue-400 flex items-center justify-center">
                <Calendar size={16} />
              </div>
              <h2 className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
                Próximos Eventos
              </h2>
            </div>
            <Link
              to="/eventos"
              className="text-xs font-bold text-[#1B3B6B] dark:text-blue-400 hover:underline"
            >
              Ver agenda
            </Link>
          </div>

          {upcomingEvents.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              Nenhum evento agendado no momento.
            </p>
          ) : (
            <div className="space-y-3">
              {upcomingEvents.map((ev) => {
                const d = new Date(ev.data_hora);
                const isInscribed = inscribedIds.includes(ev.id);
                return (
                  <button
                    key={ev.id}
                    onClick={() => setSelectedEvent(ev)}
                    className="w-full text-left flex items-center gap-3.5 p-3 rounded-2xl bg-slate-100/70 dark:bg-white/5 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
                  >
                    <div className="w-12 h-12 rounded-xl btn-premium flex flex-col items-center justify-center shrink-0">
                      <span className="text-[10px] font-bold uppercase leading-none text-amber-200">
                        {d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}
                      </span>
                      <span className="text-base font-extrabold leading-tight">{d.getDate()}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {ev.titulo}
                        </h4>
                        {isInscribed && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                            Inscrito
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5 truncate">
                        <span className="inline-flex items-center gap-1">
                          <Clock size={11} />
                          {d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin size={11} /> {ev.endereco}
                        </span>
                      </p>
                    </div>
                    <ChevronRight size={16} className="text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="card-premium rounded-[1.75rem] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <HeartHandshake size={16} />
              </div>
              <h2 className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
                Pedidos de Oração
              </h2>
            </div>
            <Link
              to="/oracao"
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Orar / Pedir
            </Link>
          </div>

          {recentPrayers.length === 0 ? (
            <div className="text-center py-6">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Nenhum pedido compartilhado ainda.
              </p>
              <Link
                to="/oracao"
                className="inline-block mt-2 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Compartilhar primeiro pedido
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {recentPrayers.map((p) => (
                <Link
                  key={p.id}
                  to="/oracao"
                  className="block p-3.5 rounded-2xl bg-slate-100/70 dark:bg-white/5 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors"
                >
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {p.profile?.nome || "Membro"}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-1 leading-relaxed">
                    “{p.texto}”
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Modal Rápido de Inscrição em Evento */}
      <AnimatePresence>
        {selectedEvent && (
          <div
            className="fixed inset-0 z-[100] bg-slate-950/65 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setSelectedEvent(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-[#0E1629] w-full max-w-md rounded-t-[2rem] sm:rounded-[2rem] p-6 shadow-2xl border border-white/20 space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-block text-[11px] font-bold uppercase tracking-wide px-3 py-1 rounded-full bg-blue-500/15 text-[#1B3B6B] dark:text-blue-300">
                    {selectedEvent.tipo === "pago"
                      ? `R$ ${Number(selectedEvent.preco || 0).toFixed(2)}`
                      : selectedEvent.tipo}
                  </span>
                  <h3 className="font-heading text-xl font-extrabold text-slate-900 dark:text-white mt-2">
                    {selectedEvent.titulo}
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedEvent(null)}
                  className="p-2 rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300"
                >
                  <X size={18} />
                </button>
              </div>

              {selectedEvent.descricao && (
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {selectedEvent.descricao}
                </p>
              )}

              <div className="space-y-2 text-xs text-slate-500 dark:text-slate-400">
                <p className="flex items-center gap-2">
                  <Clock size={14} />
                  {new Date(selectedEvent.data_hora).toLocaleString("pt-BR", {
                    dateStyle: "long",
                    timeStyle: "short",
                  })}
                </p>
                <p className="flex items-center gap-2">
                  <MapPin size={14} /> {selectedEvent.endereco}
                </p>
              </div>

              {selectedEvent.tipo === "pago" && selectedEvent.pix_key && (
                <div className="p-4 rounded-2xl bg-slate-900 text-white flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <QrCode size={20} className="text-amber-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[11px] text-slate-400">Chave Pix</p>
                      <p className="text-sm font-bold truncate">{selectedEvent.pix_key}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(selectedEvent.pix_key || "");
                      showToast("Chave Pix copiada!", "info");
                    }}
                    className="p-2 rounded-lg bg-white/10 hover:bg-white/20 shrink-0"
                  >
                    <Copy size={15} />
                  </button>
                </div>
              )}

              {selectedEvent.tipo === "cota" && selectedEvent.cota_desc && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-start gap-3">
                  <AlertCircle size={18} className="text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-amber-800 dark:text-amber-300">O que levar</p>
                    <p className="text-xs text-amber-700 dark:text-amber-200 mt-0.5">
                      {selectedEvent.cota_desc}
                    </p>
                  </div>
                </div>
              )}

              {inscribedIds.includes(selectedEvent.id) ? (
                <div className="w-full py-3.5 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold text-sm flex items-center justify-center gap-2">
                  <CheckCircle2 size={18} /> Presença confirmada
                </div>
              ) : (
                <button
                  onClick={handleInscribe}
                  disabled={subscribing}
                  className="w-full py-3.5 rounded-2xl btn-premium font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {subscribing ? <Loader2 size={18} className="animate-spin" /> : "Confirmar Inscrição"}
                </button>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
