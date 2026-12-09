import React, { useState, useEffect, useCallback } from "react";
import {
  HeartHandshake,
  Send,
  Trash2,
  Loader2,
  Clock,
  Plus,
  X,
  Sparkles,
  CheckCircle2,
  PartyPopper,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { motion, AnimatePresence } from "motion/react";
import { supabase, type KefelOracao } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

type PrayerTab = "todos" | "testemunhos" | "orando" | "meus";

export function PrayerWall() {
  const { user, showToast } = useAuth();
  const [prayers, setPrayers] = useState<KefelOracao[]>([]);
  const [prayerCounts, setPrayerCounts] = useState<Record<string, number>>({});
  const [myPrayingIds, setMyPrayingIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<PrayerTab>("todos");

  const [showComposer, setShowComposer] = useState(false);
  const [newPrayer, setNewPrayer] = useState("");
  const [sending, setSending] = useState(false);

  // Modal "Deus respondeu!" (Testemunho)
  const [answeringPrayer, setAnsweringPrayer] = useState<KefelOracao | null>(null);
  const [testemunhoText, setTestemunhoText] = useState("");
  const [savingAnswer, setSavingAnswer] = useState(false);

  const loadPrayers = useCallback(async () => {
    const [oracaoRes, interactionsRes, profilesRes] = await Promise.all([
      supabase
        .from("kefel_oracao")
        .select("id, user_id, texto, respondida, testemunho, respondida_em, created_at")
        .order("created_at", { ascending: false })
        .limit(120),
      supabase
        .from("kefel_feed_interactions")
        .select("user_id, item_id")
        .eq("interaction_type", "prayer"),
      supabase.from("kefel_profiles").select("id, nome, avatar_url"),
    ]);

    const profileMap = new Map(
      (profilesRes.data || []).map((p: any) => [p.id, { nome: p.nome, avatar_url: p.avatar_url }])
    );

    const list: KefelOracao[] = (oracaoRes.data || []).map((o: any) => ({
      ...o,
      profile: profileMap.get(o.user_id) || { nome: "Membro", avatar_url: null },
    }));

    const counts: Record<string, number> = {};
    const mine: string[] = [];
    (interactionsRes.data || []).forEach((row: any) => {
      counts[row.item_id] = (counts[row.item_id] || 0) + 1;
      if (user && row.user_id === user.id) {
        mine.push(row.item_id);
      }
    });

    setPrayers(list);
    setPrayerCounts(counts);
    setMyPrayingIds(mine);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    loadPrayers();
  }, [loadPrayers]);

  useEffect(() => {
    const channel = supabase
      .channel("prayers-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "kefel_oracao" }, () => {
        loadPrayers();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "kefel_feed_interactions" }, () => {
        loadPrayers();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadPrayers]);

  const handleSubmitPrayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newPrayer.trim() || sending) return;
    setSending(true);

    const { error } = await supabase.from("kefel_oracao").insert({
      user_id: user.id,
      texto: newPrayer.trim(),
    });

    if (!error) {
      showToast("Pedido de oração publicado!");
      setNewPrayer("");
      setShowComposer(false);
      await loadPrayers();
    } else {
      showToast("Erro ao publicar pedido: " + error.message, "error");
    }
    setSending(false);
  };

  const handleMarkAnswered = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answeringPrayer || savingAnswer) return;
    setSavingAnswer(true);

    const { data, error } = await supabase.rpc("mark_prayer_answered", {
      p_prayer_id: answeringPrayer.id,
      p_testemunho: testemunhoText.trim() || "Deus respondeu essa oração!",
    });

    if (!error && data?.success) {
      showToast("Glória a Deus! Testemunho publicado no mural.");
      setAnsweringPrayer(null);
      setTestemunhoText("");
      await loadPrayers();
    } else {
      showToast(data?.message || error?.message || "Erro ao registrar testemunho.", "error");
    }
    setSavingAnswer(false);
  };

  const handleTogglePray = async (prayerId: string) => {
    if (!user) return;
    const alreadyPraying = myPrayingIds.includes(prayerId);

    if (alreadyPraying) {
      setMyPrayingIds((prev) => prev.filter((id) => id !== prayerId));
      setPrayerCounts((prev) => ({ ...prev, [prayerId]: Math.max(0, (prev[prayerId] || 1) - 1) }));
    } else {
      setMyPrayingIds((prev) => [...prev, prayerId]);
      setPrayerCounts((prev) => ({ ...prev, [prayerId]: (prev[prayerId] || 0) + 1 }));
    }

    if (alreadyPraying) {
      await supabase
        .from("kefel_feed_interactions")
        .delete()
        .eq("user_id", user.id)
        .eq("item_id", prayerId)
        .eq("interaction_type", "prayer");
    } else {
      const { error } = await supabase.from("kefel_feed_interactions").insert({
        user_id: user.id,
        item_id: prayerId,
        item_type: "oracao",
        interaction_type: "prayer",
      });
      if (!error) showToast("Você entrou em oração por este pedido!", "info");
    }
  };

  const handleDeletePrayer = async (prayerId: string) => {
    if (!window.confirm("Deseja remover este pedido de oração?")) return;
    const { error } = await supabase.from("kefel_oracao").delete().eq("id", prayerId);
    if (!error) {
      setPrayers((prev) => prev.filter((p) => p.id !== prayerId));
      showToast("Pedido removido.");
    } else {
      showToast("Não foi possível remover o pedido.", "error");
    }
  };

  const testimoniesCount = prayers.filter((p) => p.respondida).length;
  const filtered = prayers.filter((p) => {
    if (activeTab === "testemunhos") return Boolean(p.respondida);
    if (activeTab === "orando") return myPrayingIds.includes(p.id);
    if (activeTab === "meus") return p.user_id === user?.id;
    return true;
  });

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-500">
            Intercessão & Fé
          </p>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5">
            Oração & Testemunhos
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Compartilhe pedidos, interceda e celebre orações respondidas.
          </p>
        </div>

        <button
          onClick={() => setShowComposer((v) => !v)}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl btn-premium font-bold text-sm shrink-0"
        >
          {showComposer ? <X size={17} /> : <Plus size={17} />}
          <span>{showComposer ? "Fechar" : "Pedir Oração"}</span>
        </button>
      </div>

      {/* Composer */}
      <AnimatePresence>
        {showComposer && (
          <motion.form
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            onSubmit={handleSubmitPrayer}
            className="card-premium rounded-3xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
              <Sparkles size={16} />
              <span className="text-xs font-bold">Novo pedido de oração</span>
            </div>
            <textarea
              required
              rows={4}
              value={newPrayer}
              onChange={(e) => setNewPrayer(e.target.value)}
              placeholder="Como podemos orar por você ou pela sua família hoje?"
              className="w-full rounded-2xl input-premium p-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 resize-none"
            />
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-slate-400">Visível para a comunidade Kefel.</p>
              <button
                type="submit"
                disabled={sending || !newPrayer.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl btn-premium font-bold text-xs disabled:opacity-50"
              >
                {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={14} />}
                <span>Publicar</span>
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Tabs */}
      <div className="grid grid-cols-4 p-1 rounded-2xl bg-slate-200/70 dark:bg-white/5 gap-1">
        {(
          [
            { id: "todos", label: `Pedidos (${prayers.length})` },
            { id: "testemunhos", label: `Testemunhos (${testimoniesCount})` },
            { id: "orando", label: `Orando (${myPrayingIds.length})` },
            { id: "meus", label: "Meus" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`py-2 px-1 text-[11px] sm:text-xs font-bold rounded-xl transition-all truncate ${
              activeTab === tab.id
                ? "bg-white dark:bg-[#1B3B6B] text-slate-900 dark:text-white shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* List */}
      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="animate-spin text-indigo-500" size={26} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card-premium rounded-3xl p-12 text-center space-y-3">
          {activeTab === "testemunhos" ? (
            <PartyPopper size={36} className="mx-auto text-amber-400" />
          ) : (
            <HeartHandshake size={36} className="mx-auto text-slate-300 dark:text-slate-600" />
          )}
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            {activeTab === "testemunhos"
              ? "Nenhum testemunho publicado ainda."
              : activeTab === "orando"
              ? "Você ainda não marcou nenhum pedido."
              : activeTab === "meus"
              ? "Você ainda não publicou pedidos de oração."
              : "Nenhum pedido publicado ainda."}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {activeTab === "testemunhos"
              ? "Quando Deus responder uma oração, toque em “Deus respondeu!” para edificar a igreja."
              : "Toque em “Pedir Oração” para compartilhar com os irmãos."}
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((item) => {
            const isPraying = myPrayingIds.includes(item.id);
            const count = prayerCounts[item.id] || 0;
            const isOwner = item.user_id === user?.id;
            const canManage = isOwner || user?.role === "master";

            return (
              <div
                key={item.id}
                className={`card-premium rounded-3xl p-5 space-y-3.5 ${
                  item.respondida ? "ring-2 ring-amber-400/40" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center text-xs font-bold overflow-hidden shrink-0">
                      {item.profile?.avatar_url ? (
                        <img
                          src={item.profile.avatar_url}
                          alt={item.profile.nome}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        (item.profile?.nome || "M").charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {item.profile?.nome || "Membro"}
                        </p>
                        {item.respondida && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 text-[10px] font-extrabold">
                            <Sparkles size={10} /> Oração Respondida
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Clock size={11} />
                        {formatDistanceToNow(new Date(item.created_at), {
                          addSuffix: true,
                          locale: ptBR,
                        })}
                      </p>
                    </div>
                  </div>

                  {isOwner && (
                    <button
                      onClick={() => handleDeletePrayer(item.id)}
                      aria-label="Excluir pedido"
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                  {item.texto}
                </p>

                {/* Bloco de Testemunho quando respondida */}
                {item.respondida && item.testemunho && (
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/12 to-orange-500/10 border border-amber-400/30 space-y-1">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                      <PartyPopper size={13} /> Testemunho
                    </p>
                    <p className="text-xs sm:text-sm text-slate-800 dark:text-amber-50 leading-relaxed font-medium">
                      “{item.testemunho}”
                    </p>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between gap-2 flex-wrap">
                  <button
                    onClick={() => handleTogglePray(item.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all active:scale-95 ${
                      isPraying
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20"
                    }`}
                  >
                    <HeartHandshake size={15} />
                    <span>{isPraying ? "Estou orando" : "Vou orar"}</span>
                    {count > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          isPraying ? "bg-white/20 text-white" : "bg-indigo-500/20"
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>

                  {canManage && !item.respondida && (
                    <button
                      onClick={() => {
                        setAnsweringPrayer(item);
                        setTestemunhoText("");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-bold transition-colors"
                    >
                      <CheckCircle2 size={14} /> Deus respondeu!
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Registrar Testemunho */}
      {answeringPrayer && (
        <div
          className="fixed inset-0 z-[130] bg-slate-950/70 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAnsweringPrayer(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[2rem] sm:rounded-[2rem] bg-white dark:bg-[#0D1426] border border-white/15 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl btn-gold flex items-center justify-center">
                  <PartyPopper size={17} />
                </div>
                <div>
                  <h3 className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
                    Glória a Deus!
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Conte como Deus respondeu essa oração
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAnsweringPrayer(null)}
                className="p-2 rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleMarkAnswered} className="space-y-4">
              <textarea
                required
                rows={4}
                value={testemunhoText}
                onChange={(e) => setTestemunhoText(e.target.value)}
                placeholder="Compartilhe seu testemunho para edificar a fé da igreja..."
                className="w-full rounded-2xl input-premium p-3.5 text-sm text-slate-900 dark:text-white resize-none"
              />
              <button
                type="submit"
                disabled={savingAnswer || !testemunhoText.trim()}
                className="w-full py-3.5 rounded-2xl btn-gold font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {savingAnswer ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                <span>Publicar Testemunho</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
