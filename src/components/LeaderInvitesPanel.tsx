import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck,
  Plus,
  Copy,
  CopyCheck,
  Share2,
  Trash2,
  Loader2,
  CheckCircle2,
  Clock,
  Users,
} from "lucide-react";
import { supabase, type KefelCelula, type KefelLiderConvite } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

function generateToken() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  const arr = new Uint8Array(12);
  crypto.getRandomValues(arr);
  for (let i = 0; i < arr.length; i++) out += chars[arr[i] % chars.length];
  return out;
}

export function LeaderInvitesPanel() {
  const { user, showToast } = useAuth();
  const [invites, setInvites] = useState<KefelLiderConvite[]>([]);
  const [celulas, setCelulas] = useState<KefelCelula[]>([]);
  const [loading, setLoading] = useState(true);

  const [nome, setNome] = useState("");
  const [celulaId, setCelulaId] = useState("");
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [invRes, celRes] = await Promise.all([
      supabase
        .from("kefel_lider_convites")
        .select("*, kefel_celulas(id, nome, dia_semana)")
        .order("created_at", { ascending: false }),
      supabase.from("kefel_celulas").select("id, nome, dia_semana, lider_id").order("nome"),
    ]);

    if (!invRes.error) setInvites((invRes.data || []) as KefelLiderConvite[]);
    if (!celRes.error) setCelulas((celRes.data || []) as KefelCelula[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !nome.trim() || creating) return;
    setCreating(true);

    const token = generateToken();
    const { error } = await supabase.from("kefel_lider_convites").insert({
      token,
      nome: nome.trim(),
      celula_id: celulaId || null,
      criado_por: user.id,
    });

    if (!error) {
      showToast("Convite de líder criado! Copie ou envie o link.");
      setNome("");
      setCelulaId("");
      await loadData();
    } else {
      showToast("Erro ao criar convite: " + error.message, "error");
    }
    setCreating(false);
  };

  const getInviteUrl = (token: string) =>
    `${window.location.origin}/convite-lider/${token}`;

  const copyLink = (inv: KefelLiderConvite) => {
    navigator.clipboard.writeText(getInviteUrl(inv.token));
    setCopiedId(inv.id);
    showToast("Link do líder copiado!", "info");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const shareWhatsApp = (inv: KefelLiderConvite) => {
    const celTxt = inv.kefel_celulas?.nome ? ` da célula *${inv.kefel_celulas.nome}*` : "";
    const msg = `Olá, *${inv.nome}*! 🙌\n\nVocê foi cadastrado(a) como *Líder*${celTxt} no app *Kefel Discipulado*.\n\nAcesse o link abaixo para criar sua senha e acessar seu painel de liderança:\n${getInviteUrl(inv.token)}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const deleteInvite = async (id: string) => {
    if (!window.confirm("Remover este convite?")) return;
    const { error } = await supabase.from("kefel_lider_convites").delete().eq("id", id);
    if (!error) {
      setInvites((prev) => prev.filter((i) => i.id !== id));
      showToast("Convite removido.", "info");
    }
  };

  return (
    <div className="space-y-6">
      {/* Formulário Criar Líder */}
      <form
        onSubmit={handleCreateInvite}
        className="card-premium rounded-3xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl btn-premium flex items-center justify-center shrink-0">
            <ShieldCheck size={19} />
          </div>
          <div>
            <h2 className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
              Cadastrar & Convidar Líder
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Gere um link exclusivo para o líder fazer o 1º acesso com e-mail e senha.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Nome do Líder
            </label>
            <input
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex: Lucas Mendes"
              className="w-full px-3.5 py-2.5 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Célula que vai liderar
            </label>
            <select
              value={celulaId}
              onChange={(e) => setCelulaId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
            >
              <option value="">Selecionar célula...</option>
              {celulas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome} {c.dia_semana ? `(${c.dia_semana})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={creating || !nome.trim()}
              className="w-full py-2.5 px-4 rounded-xl btn-premium text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {creating ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              <span>Gerar</span>
            </button>
          </div>
        </div>
      </form>

      {/* Lista de Convites de Líderes */}
      <div className="space-y-3">
        <h3 className="font-heading text-sm font-bold text-slate-700 dark:text-slate-300 px-1">
          Convites Gerados ({invites.length})
        </h3>

        {loading ? (
          <div className="py-10 flex justify-center">
            <Loader2 className="animate-spin text-[#1B3B6B]" />
          </div>
        ) : invites.length === 0 ? (
          <div className="card-premium rounded-3xl p-8 text-center text-sm text-slate-500">
            Nenhum convite de líder gerado ainda. Cadastre o primeiro acima!
          </div>
        ) : (
          <div className="space-y-2.5">
            {invites.map((inv) => (
              <div
                key={inv.id}
                className="card-premium rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-heading text-sm font-bold text-slate-900 dark:text-white truncate">
                      {inv.nome}
                    </p>
                    {inv.usado ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                        <CheckCircle2 size={11} /> Cadastrado
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                        <Clock size={11} /> Aguardando 1º acesso
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
                    <Users size={12} />
                    <span>{inv.kefel_celulas?.nome || "Sem célula definida"}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!inv.usado && (
                    <>
                      <button
                        onClick={() => copyLink(inv)}
                        className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        {copiedId === inv.id ? (
                          <>
                            <CopyCheck size={14} className="text-emerald-500" /> Copiado
                          </>
                        ) : (
                          <>
                            <Copy size={14} /> Copiar Link
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => shareWhatsApp(inv)}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Share2 size={14} /> WhatsApp
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => deleteInvite(inv.id)}
                    className="p-2 rounded-xl bg-rose-500/10 text-rose-500 hover:bg-rose-500/20"
                    title="Remover convite"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
