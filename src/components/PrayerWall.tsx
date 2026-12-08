import React, { useState, useEffect, useCallback } from "react";
import { HeartHandshake, Send, Trash2, Loader2, Clock, Plus, X, Sparkles } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { motion, AnimatePresence } from "motion/react";
import { supabase, type KefelOracao } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

type PrayerTab = "todos" | "orando" | "meus";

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

  const loadPrayers = useCallback(async () => {
    const [oracaoRes, interactionsRes, profilesRes] = await Promise.all([
      supabase
        .from("kefel_oracao")
        .select("id, user_id, texto, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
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

  // Atualização em tempo real de pedidos e intercessões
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

  const handleTogglePray = async (prayerId: string) => {
    if (!user) return;
    const alreadyPraying = myPrayingIds.includes(prayerId);

    // Atualização otimista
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

  const filtered = prayers.filter((p) => {
    if (activeTab === "orando") return myPrayingIds.includes(p.id);
    if (activeTab === "meus") return p.user_id === user?.id;
    return true;
  });

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Pedidos de Oração
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Compartilhe seus pedidos e interceda pelos irmãos da comunidade.
          </p>
        </div>

        <button
          onClick={() => setShowComposer((v) => !v)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm active:scale-95 transition-all shrink-0"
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
            className="rounded-2xl bg-white dark:bg-[#111827] border border-indigo-200 dark:border-indigo-500/30 p-5 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
              <Sparkles size={16} />
              <span className="text-xs font-semibold">Novo pedido de oração</span>
            </div>
            <textarea
              required
              rows={4}
              value={newPrayer}
              onChange={(e) => setNewPrayer(e.target.value)}
              placeholder="Como podemos orar por você ou pela sua família hoje?"
              className="w-full rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 p-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none"
            />
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-slate-400">Visível para a comunidade Kefel.</p>
              <button
                type="submit"
                disabled={sending || !newPrayer.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm disabled:opacity-50 transition-colors"
              >
                {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={15} />}
                <span>Publicar</span>
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Tabs */}
      <div className="grid grid-cols-3 p-1 rounded-xl bg-slate-200/70 dark:bg-white/5">
        {(
          [
            { id: "todos", label: `Todos (${prayers.length})` },
            { id: "orando", label: `Estou orando (${myPrayingIds.length})` },
            { id: "meus", label: "Meus pedidos" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`py-2 text-xs font-semibold rounded-lg transition-all ${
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
        <div className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-12 text-center space-y-3">
          <HeartHandshake size={36} className="mx-auto text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {activeTab === "orando"
              ? "Você ainda não marcou nenhum pedido."
              : activeTab === "meus"
              ? "Você ainda não publicou pedidos de oração."
              : "Nenhum pedido publicado ainda."}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Toque em “Pedir Oração” para compartilhar com os irmãos.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((item) => {
            const isPraying = myPrayingIds.includes(item.id);
            const count = prayerCounts[item.id] || 0;
            const canDelete = item.user_id === user?.id || user?.role === "master";

            return (
              <div
                key={item.id}
                className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-5 shadow-sm space-y-3.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-bold overflow-hidden shrink-0">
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
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {item.profile?.nome || "Membro"}
                      </p>
                      <p className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Clock size={11} />
                        {formatDistanceToNow(new Date(item.created_at), {
                          addSuffix: true,
                          locale: ptBR,
                        })}
                      </p>
                    </div>
                  </div>

                  {canDelete && (
                    <button
                      onClick={() => handleDeletePrayer(item.id)}
                      aria-label="Excluir pedido"
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                  {item.texto}
                </p>

                <div className="pt-2 border-t border-slate-100 dark:border-white/5 flex items-center justify-between">
                  <button
                    onClick={() => handleTogglePray(item.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all active:scale-95 ${
                      isPraying
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/20"
                    }`}
                  >
                    <HeartHandshake size={15} />
                    <span>{isPraying ? "Estou orando" : "Vou orar"}</span>
                    {count > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                          isPraying ? "bg-white/20 text-white" : "bg-indigo-200/70 dark:bg-indigo-500/30"
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>

                  {count > 0 && (
                    <span className="text-xs text-slate-400">
                      {count} {count === 1 ? "pessoa orando" : "pessoas orando"}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
