import React, { useState, useEffect, useCallback } from "react";
import {
  UserPlus,
  Calendar,
  Droplets,
  Copy,
  CopyCheck,
  Share2,
  Trash2,
  Loader2,
  CheckCircle2,
  Clock,
  Link2,
} from "lucide-react";
import { supabase, type KefelCelula, type KefelMembroConvite } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

export function MemberPreRegisterPanel() {
  const { user, showToast } = useAuth();
  const isMaster = user?.role === "master";

  const [celulas, setCelulas] = useState<KefelCelula[]>([]);
  const [selectedCelulaId, setSelectedCelulaId] = useState<string>("");
  const [preMembers, setPreMembers] = useState<KefelMembroConvite[]>([]);
  const [loading, setLoading] = useState(true);

  // Campos pedidos pelo usuário: Nome, Data de Nascimento e Batizado (só isso!)
  const [nome, setNome] = useState("");
  const [dataNascimento, setDataNascimento] = useState("");
  const [batizado, setBatizado] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const loadCells = useCallback(async () => {
    const { data } = await supabase.from("kefel_celulas").select("*").order("nome");
    const all = (data || []) as KefelCelula[];
    const allowed = isMaster
      ? all
      : all.filter((c) => c.lider_id === user?.id || c.id === user?.celula_id);

    setCelulas(allowed);
    if (allowed.length > 0 && !selectedCelulaId) {
      setSelectedCelulaId(allowed[0].id);
    }
    setLoading(false);
  }, [isMaster, user?.id, user?.celula_id, selectedCelulaId]);

  const loadPreMembers = useCallback(async (celId: string) => {
    if (!celId) {
      setPreMembers([]);
      return;
    }
    const { data } = await supabase
      .from("kefel_membros_convites")
      .select("*")
      .eq("celula_id", celId)
      .order("nome", { ascending: true });

    setPreMembers((data || []) as KefelMembroConvite[]);
  }, []);

  useEffect(() => {
    loadCells();
  }, [loadCells]);

  useEffect(() => {
    if (selectedCelulaId) loadPreMembers(selectedCelulaId);
  }, [selectedCelulaId, loadPreMembers]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedCelulaId || !nome.trim() || saving) return;
    setSaving(true);

    const { error } = await supabase.from("kefel_membros_convites").insert({
      celula_id: selectedCelulaId,
      nome: nome.trim(),
      data_nascimento: dataNascimento || null,
      batizado,
      cadastrado_por: user.id,
    });

    if (!error) {
      showToast(`${nome.trim()} adicionado(a) à lista da célula!`);
      setNome("");
      setDataNascimento("");
      setBatizado(false);
      await loadPreMembers(selectedCelulaId);
    } else {
      showToast("Erro ao cadastrar membro: " + error.message, "error");
    }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Remover este pré-cadastro da lista?")) return;
    const { error } = await supabase.from("kefel_membros_convites").delete().eq("id", id);
    if (!error) {
      setPreMembers((prev) => prev.filter((m) => m.id !== id));
      showToast("Removido da lista.", "info");
    }
  };

  const currentCell = celulas.find((c) => c.id === selectedCelulaId);
  const cellInviteLink = selectedCelulaId
    ? `${window.location.origin}/login?celula=${selectedCelulaId}&modo=cadastro`
    : "";

  const handleCopyCellLink = () => {
    if (!cellInviteLink) return;
    navigator.clipboard.writeText(cellInviteLink);
    setCopiedLink(true);
    showToast("Link da célula copiado!", "info");
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleShareCellWhatsApp = () => {
    if (!cellInviteLink || !currentCell) return;
    const msg = `Paz! 🙌\n\nO novo app do *Kefel Discipulado* chegou! Seu nome já está cadastrado na *${currentCell.nome}*.\n\nToque no link abaixo, escolha seu nome e complete com seu e-mail, senha e WhatsApp:\n${cellInviteLink}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, "_blank");
  };

  if (loading) {
    return (
      <div className="py-12 flex justify-center">
        <Loader2 className="animate-spin text-[#1B3B6B]" />
      </div>
    );
  }

  if (celulas.length === 0) {
    return (
      <div className="card-premium rounded-3xl p-8 text-center text-sm text-slate-500">
        Nenhuma célula vinculada ao seu perfil ainda. Peça ao Discipulador para vincular sua célula.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Seletor de Célula (se tiver mais de uma) + Link de Convite dos Membros */}
      <div className="hero-celestial rounded-3xl p-5 sm:p-6 text-white space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300">
              Link de 1º Acesso dos Membros
            </p>
            <h2 className="font-heading text-lg font-extrabold mt-0.5">
              {currentCell?.nome}
            </h2>
            <p className="text-xs text-blue-100/80 mt-0.5">
              Envie no grupo da célula — o membro toca no próprio nome e completa o cadastro!
            </p>
          </div>

          {celulas.length > 1 && (
            <select
              value={selectedCelulaId}
              onChange={(e) => setSelectedCelulaId(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-white/15 border border-white/20 text-white text-xs font-bold outline-none"
            >
              {celulas.map((c) => (
                <option key={c.id} value={c.id} className="text-slate-900">
                  {c.nome}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1 flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-black/25 border border-white/10 text-xs text-blue-100 truncate">
            <Link2 size={14} className="shrink-0 text-amber-300" />
            <span className="truncate">{cellInviteLink}</span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleCopyCellLink}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              {copiedLink ? <CopyCheck size={14} className="text-emerald-300" /> : <Copy size={14} />}
              <span>{copiedLink ? "Copiado" : "Copiar"}</span>
            </button>
            <button
              onClick={handleShareCellWhatsApp}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors shadow-lg shadow-emerald-900/30"
            >
              <Share2 size={14} /> Enviar no WhatsApp
            </button>
          </div>
        </div>
      </div>

      {/* Formulário Simples: Nome, Data de Nascimento, Batizado */}
      <form onSubmit={handleAddMember} className="card-premium rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl btn-premium flex items-center justify-center shrink-0">
            <UserPlus size={18} />
          </div>
          <div>
            <h3 className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
              Cadastrar Membro na Célula
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Preencha apenas nome, data de nascimento e se é batizado.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Nome completo do membro
            </label>
            <input
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex: Maria Clara Souza"
              className="w-full px-3.5 py-2.5 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Data de nascimento
            </label>
            <input
              type="date"
              required
              value={dataNascimento}
              onChange={(e) => setDataNascimento(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              É batizado(a)?
            </label>
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-white/5 h-[42px]">
              <button
                type="button"
                onClick={() => setBatizado(true)}
                className={`rounded-lg text-xs font-bold transition-all ${
                  batizado
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                Sim
              </button>
              <button
                type="button"
                onClick={() => setBatizado(false)}
                className={`rounded-lg text-xs font-bold transition-all ${
                  !batizado
                    ? "bg-slate-800 dark:bg-white/15 text-white shadow-sm"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                Não
              </button>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving || !nome.trim()}
          className="w-full sm:w-auto px-6 py-3 rounded-xl btn-premium text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={15} />}
          <span>Adicionar Membro</span>
        </button>
      </form>

      {/* Lista de Membros Pré-Cadastrados */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="font-heading text-sm font-bold text-slate-700 dark:text-slate-300">
            Lista da Célula ({preMembers.length})
          </h3>
          <span className="text-xs text-slate-400">
            {preMembers.filter((m) => m.claimed_by).length} ativos no app
          </span>
        </div>

        {preMembers.length === 0 ? (
          <div className="card-premium rounded-3xl p-8 text-center text-sm text-slate-500">
            Nenhum membro pré-cadastrado nesta célula ainda. Adicione os nomes acima!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {preMembers.map((m) => (
              <div
                key={m.id}
                className="card-premium rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {m.nome}
                    </p>
                    {m.claimed_by ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                        <CheckCircle2 size={10} /> No app
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                        <Clock size={10} /> Aguardando
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {m.data_nascimento && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={11} />
                        {new Date(m.data_nascimento + "T12:00:00").toLocaleDateString("pt-BR")}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        m.batizado ? "text-sky-600 dark:text-sky-400" : "text-slate-400"
                      }`}
                    >
                      <Droplets size={11} />
                      {m.batizado ? "Batizado" : "Não batizado"}
                    </span>
                  </div>
                </div>

                {!m.claimed_by && (
                  <button
                    onClick={() => handleDelete(m.id)}
                    className="p-2 rounded-xl bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 shrink-0"
                    title="Remover pré-cadastro"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
