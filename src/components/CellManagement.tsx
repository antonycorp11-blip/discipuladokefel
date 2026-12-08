import React, { useState, useEffect, useCallback } from "react";
import {
  Users,
  Plus,
  X,
  Loader2,
  Trash2,
  Shield,
  Camera,
  Clock,
  ChevronDown,
  ChevronUp,
  Pencil,
} from "lucide-react";
import { supabase, type KefelCelula } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

export function CellManagement({ embedded = false }: { embedded?: boolean }) {
  const { user, deleteProfile, promoteToLeader, showToast } = useAuth();
  const isMaster = user?.role === "master";

  const [celulas, setCelulas] = useState<KefelCelula[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedCellId, setExpandedCellId] = useState<string | null>(null);

  // Modal Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingCellId, setEditingCellId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [diaSemana, setDiaSemana] = useState("Quarta-feira");
  const [liderId, setLiderId] = useState<string>("");
  const [metaCelula, setMetaCelula] = useState(0);
  const [metaCulto, setMetaCulto] = useState(0);
  const [metaEvento, setMetaEvento] = useState(0);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [celRes, profRes] = await Promise.all([
      supabase
        .from("kefel_celulas")
        .select("*, lider:lider_id(id, nome, avatar_url)")
        .order("nome", { ascending: true }),
      supabase
        .from("kefel_profiles")
        .select("id, nome, avatar_url, celula_id, role")
        .order("nome", { ascending: true }),
    ]);

    if (!celRes.error) setCelulas((celRes.data || []) as KefelCelula[]);
    if (!profRes.error) setMembers(profRes.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const resetForm = () => {
    setNome("");
    setDiaSemana("Quarta-feira");
    setLiderId("");
    setMetaCelula(0);
    setMetaCulto(0);
    setMetaEvento(0);
    setImageFile(null);
    setImagePreview(null);
    setEditingCellId(null);
  };

  const handleOpenEdit = (cell: KefelCelula) => {
    setEditingCellId(cell.id);
    setNome(cell.nome);
    setDiaSemana(cell.dia_semana || "Quarta-feira");
    setLiderId(cell.lider_id || "");
    setMetaCelula(cell.meta_celula || 0);
    setMetaCulto(cell.meta_culto || 0);
    setMetaEvento(cell.meta_evento || 0);
    setImagePreview(cell.imagem_url || null);
    setImageFile(null);
    setShowAddForm(true);
  };

  const handleSaveCell = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isMaster) return;
    setSaving(true);

    try {
      let imageUrl = "";
      if (imageFile) {
        const ext = imageFile.name.split(".").pop();
        const fileName = `cell_${Date.now()}.${ext}`;
        const { data: upData, error: upErr } = await supabase.storage
          .from("kefel-eventos")
          .upload(fileName, imageFile, { upsert: true });
        if (upErr) throw upErr;
        const { data: urlData } = supabase.storage.from("kefel-eventos").getPublicUrl(upData.path);
        imageUrl = urlData.publicUrl;
      }

      const payload: Record<string, any> = {
        nome: nome.trim(),
        dia_semana: diaSemana,
        lider_id: liderId || null,
        meta_celula: Number(metaCelula) || 0,
        meta_culto: Number(metaCulto) || 0,
        meta_evento: Number(metaEvento) || 0,
      };
      if (imageUrl) payload.imagem_url = imageUrl;

      if (editingCellId) {
        const { error } = await supabase.from("kefel_celulas").update(payload).eq("id", editingCellId);
        if (error) throw error;
        showToast("Célula atualizada!");
      } else {
        const { error } = await supabase
          .from("kefel_celulas")
          .insert({ ...payload, criado_por: user.id });
        if (error) throw error;
        showToast("Nova célula criada!");
      }

      setShowAddForm(false);
      resetForm();
      await fetchData();
    } catch (err: any) {
      showToast("Erro ao salvar célula: " + (err?.message || ""), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCell = async (id: string) => {
    if (!window.confirm("Deseja realmente excluir esta célula?")) return;
    const { error } = await supabase.from("kefel_celulas").delete().eq("id", id);
    if (!error) {
      showToast("Célula excluída.");
      fetchData();
    }
  };

  const handlePromote = async (memberId: string, cellId: string) => {
    if (!window.confirm("Promover este membro a líder desta célula?")) return;
    const { success } = await promoteToLeader(memberId, cellId);
    if (success) {
      showToast("Membro promovido a líder!");
      fetchData();
    } else {
      showToast("Erro ao promover.", "error");
    }
  };

  const handleDeleteMember = async (id: string) => {
    if (!window.confirm("Excluir este membro permanentemente?")) return;
    const { success } = await deleteProfile(id);
    if (success) {
      showToast("Membro removido.");
      fetchData();
    }
  };

  if (user?.role !== "master" && user?.role !== "lider") return null;

  const visibleCells = isMaster
    ? celulas
    : celulas.filter((c) => c.lider_id === user.id || c.id === user.celula_id);

  return (
    <div className={embedded ? "space-y-5" : "max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-5"}>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
            {visibleCells.length} {visibleCells.length === 1 ? "célula" : "células"} · {members.length} cadastrados
          </p>
        </div>

        {isMaster && (
          <button
            onClick={() => {
              resetForm();
              setShowAddForm(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B3B6B] hover:bg-[#152f57] text-white text-xs font-semibold shadow-sm"
          >
            <Plus size={16} /> Nova Célula
          </button>
        )}
      </div>

      {loading ? (
        <div className="py-12 flex justify-center">
          <Loader2 className="animate-spin text-[#1B3B6B]" />
        </div>
      ) : (
        <div className="space-y-3">
          {visibleCells.map((c) => {
            const cellMembers = members.filter((m) => m.celula_id === c.id);
            const isExpanded = expandedCellId === c.id;

            return (
              <div
                key={c.id}
                className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-4 sm:p-5 shadow-sm"
              >
                <div
                  className="flex items-center justify-between gap-3 cursor-pointer"
                  onClick={() => setExpandedCellId(isExpanded ? null : c.id)}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-white/5 overflow-hidden flex items-center justify-center shrink-0">
                      {c.imagem_url ? (
                        <img src={c.imagem_url} alt={c.nome} className="w-full h-full object-cover" />
                      ) : (
                        <Users size={20} className="text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-heading text-base font-bold text-slate-900 dark:text-white truncate">
                        {c.nome}
                      </h3>
                      <div className="flex items-center flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        <span>{cellMembers.length} membros</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock size={11} /> {c.dia_semana}
                        </span>
                        {c.lider?.nome && <span>Líder: {c.lider.nome.split(" ")[0]}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isMaster && (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenEdit(c);
                          }}
                          className="p-2 rounded-lg bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10"
                          title="Editar célula e metas"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCell(c.id);
                          }}
                          className="p-2 rounded-lg bg-rose-50 dark:bg-rose-500/10 text-rose-500 hover:bg-rose-100"
                          title="Excluir célula"
                        >
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
                    {isExpanded ? (
                      <ChevronUp size={18} className="text-slate-400 ml-1" />
                    ) : (
                      <ChevronDown size={18} className="text-slate-400 ml-1" />
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-white/10 space-y-4">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5">
                        <p className="text-[11px] text-slate-400">Meta Célula</p>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {c.meta_celula || 0}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5">
                        <p className="text-[11px] text-slate-400">Meta Culto</p>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {c.meta_culto || 0}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5">
                        <p className="text-[11px] text-slate-400">Meta Evento</p>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {c.meta_evento || 0}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {cellMembers.length === 0 ? (
                        <p className="text-xs text-slate-400 text-center py-3">
                          Nenhum membro vinculado a esta célula.
                        </p>
                      ) : (
                        cellMembers.map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-white/5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-full bg-[#1B3B6B] text-white flex items-center justify-center text-xs font-bold overflow-hidden shrink-0">
                                {m.avatar_url ? (
                                  <img src={m.avatar_url} alt={m.nome} className="w-full h-full object-cover" />
                                ) : (
                                  m.nome.charAt(0).toUpperCase()
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                  {m.nome}
                                </p>
                                <p className="text-[11px] text-slate-400 capitalize">{m.role}</p>
                              </div>
                            </div>

                            {isMaster && (
                              <div className="flex items-center gap-1.5 shrink-0">
                                {m.role === "membro" && (
                                  <button
                                    onClick={() => handlePromote(m.id, c.id)}
                                    title="Promover a Líder"
                                    className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-[#1B3B6B] dark:text-blue-300"
                                  >
                                    <Shield size={14} />
                                  </button>
                                )}
                                {m.role !== "master" && (
                                  <button
                                    onClick={() => handleDeleteMember(m.id)}
                                    title="Excluir membro"
                                    className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/10 text-rose-500"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Criar / Editar Célula */}
      {showAddForm && (
        <div
          className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowAddForm(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#111827] w-full max-w-md max-h-[88dvh] rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                {editingCellId ? "Editar Célula" : "Nova Célula"}
              </h2>
              <button
                onClick={() => setShowAddForm(false)}
                className="p-2 rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveCell} className="p-6 overflow-y-auto space-y-4">
              <div className="flex justify-center">
                <label className="relative w-24 h-24 rounded-2xl bg-slate-100 dark:bg-white/5 border-2 border-dashed border-slate-300 dark:border-white/15 overflow-hidden flex items-center justify-center cursor-pointer">
                  {imagePreview ? (
                    <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <Camera size={24} className="text-slate-400" />
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setImageFile(f);
                        setImagePreview(URL.createObjectURL(f));
                      }
                    }}
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nome da Célula
                </label>
                <input
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Célula Filipenses"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Dia do Encontro
                  </label>
                  <select
                    value={diaSemana}
                    onChange={(e) => setDiaSemana(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                  >
                    {[
                      "Segunda-feira",
                      "Terça-feira",
                      "Quarta-feira",
                      "Quinta-feira",
                      "Sexta-feira",
                      "Sábado",
                      "Domingo",
                    ].map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Líder
                  </label>
                  <select
                    value={liderId}
                    onChange={(e) => setLiderId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="">Sem líder</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Meta Célula
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={metaCelula}
                    onChange={(e) => setMetaCelula(parseInt(e.target.value, 10) || 0)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-center font-bold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Meta Culto
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={metaCulto}
                    onChange={(e) => setMetaCulto(parseInt(e.target.value, 10) || 0)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-center font-bold text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Meta Evento
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={metaEvento}
                    onChange={(e) => setMetaEvento(parseInt(e.target.value, 10) || 0)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-center font-bold text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3.5 rounded-xl bg-[#1B3B6B] hover:bg-[#152f57] text-white font-semibold text-sm flex items-center justify-center gap-2"
              >
                {saving ? <Loader2 size={18} className="animate-spin" /> : editingCellId ? "Salvar Alterações" : "Criar Célula"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
