import { useState, useEffect } from "react";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { ChevronLeft, CheckCircle2, Loader2, Plus, Users, Sparkles } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

export function ReportFill() {
  const { tipo } = useParams<{ tipo: string }>();
  const [searchParams] = useSearchParams();
  const ref = searchParams.get("ref");

  const { showToast } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [todasCelulas, setTodasCelulas] = useState<any[]>([]);
  const [selectedCelula, setSelectedCelula] = useState<any | null>(null);

  const [meta, setMeta] = useState<number>(0);
  const [membros, setMembros] = useState<any[]>([]);
  const [selectedMembros, setSelectedMembros] = useState<string[]>([]);
  const [visitantes, setVisitantes] = useState<string[]>([]);
  const [newVisitor, setNewVisitor] = useState("");
  const [decisoes, setDecisoes] = useState(0);
  const [observacoes, setObservacoes] = useState("");
  const [existingReportId, setExistingReportId] = useState<string | null>(null);

  const [enviando, setEnviando] = useState(false);
  const [sucesso, setSucesso] = useState(false);

  useEffect(() => {
    supabase
      .from("kefel_celulas")
      .select("*, lider:lider_id(nome)")
      .order("nome")
      .then(({ data }) => {
        setTodasCelulas(data || []);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!selectedCelula || !ref || !tipo) return;
    let active = true;

    // Reseta seleções anteriores ao trocar de célula!
    setSelectedMembros([]);
    setVisitantes([]);
    setNewVisitor("");
    setDecisoes(0);
    setObservacoes("");
    setExistingReportId(null);

    const loadCellData = async () => {
      setLoading(true);
      if (tipo === "celula") setMeta(selectedCelula.meta_celula || 0);
      else if (tipo === "culto") setMeta(selectedCelula.meta_culto || 0);
      else setMeta(selectedCelula.meta_evento || 0);

      const [membrosRes, existingRes] = await Promise.all([
        supabase
          .from("kefel_profiles")
          .select("id, nome")
          .eq("celula_id", selectedCelula.id)
          .order("nome", { ascending: true }),
        supabase
          .from("kefel_relatorios")
          .select("*")
          .eq("celula_id", selectedCelula.id)
          .eq("tipo", tipo)
          .eq("referencia", ref)
          .maybeSingle(),
      ]);

      if (!active) return;

      const list = membrosRes.data || [];
      setMembros(list);

      if (existingRes.data) {
        const rep = existingRes.data as any;
        setExistingReportId(rep.id);
        const memberSet = new Set(list.map((m: any) => m.nome));
        const names: string[] = Array.isArray(rep.presentes_nomes) ? rep.presentes_nomes : [];
        setSelectedMembros(names.filter((n) => memberSet.has(n)));
        setVisitantes(names.filter((n) => !memberSet.has(n)));
        setDecisoes(rep.decisoes || 0);
        setObservacoes(rep.observacoes || "");
      }

      setLoading(false);
    };

    loadCellData();
    return () => {
      active = false;
    };
  }, [selectedCelula, ref, tipo]);

  if (!ref || !tipo) {
    return (
      <div className="min-h-dvh flex items-center justify-center p-6 text-center text-slate-500">
        Link de relatório inválido. Falta referência.
      </div>
    );
  }

  const totalPresentes = selectedMembros.length + visitantes.length;

  const getShortName = (fullName: string) => {
    const parts = (fullName || "").trim().split(/\s+/);
    return parts.length > 1 ? `${parts[0]} ${parts[1]}` : parts[0];
  };

  const handleSubmit = async () => {
    if (!selectedCelula || totalPresentes === 0) {
      showToast("Selecione pelo menos uma pessoa presente.", "error");
      return;
    }

    setEnviando(true);
    try {
      if (existingReportId) {
        await supabase.from("kefel_relatorios").delete().eq("id", existingReportId);
      } else {
        await supabase
          .from("kefel_relatorios")
          .delete()
          .eq("celula_id", selectedCelula.id)
          .eq("referencia", ref)
          .eq("tipo", tipo);
      }

      const { error } = await supabase.from("kefel_relatorios").insert({
        celula_id: selectedCelula.id,
        lider_id: selectedCelula.lider_id || null,
        tipo,
        presentes: totalPresentes,
        visitantes: visitantes.length,
        decisoes: Number(decisoes) || 0,
        observacoes: observacoes.trim() || null,
        presentes_nomes: [...selectedMembros, ...visitantes],
        data: new Date().toISOString().split("T")[0],
        referencia: ref,
        meta_exigida: meta,
      });

      if (error) throw error;
      setSucesso(true);
    } catch (err: any) {
      showToast("Erro ao enviar relatório: " + (err?.message || ""), "error");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 px-4 py-8">
      <div className="max-w-lg mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              if (selectedCelula && !sucesso) setSelectedCelula(null);
              else navigate("/");
            }}
            className="p-2.5 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10"
          >
            <ChevronLeft size={18} />
          </button>
          <div>
            <p className="text-xs font-semibold text-[#1B3B6B] dark:text-blue-400 uppercase">
              Relatório de {tipo}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{ref.replace(/_/g, " ")}</p>
          </div>
        </div>

        {loading ? (
          <div className="py-20 flex justify-center">
            <Loader2 className="animate-spin text-[#1B3B6B]" size={28} />
          </div>
        ) : !selectedCelula ? (
          <div className="space-y-4">
            <h1 className="font-heading text-2xl font-extrabold">Selecione sua Célula</h1>
            <div className="space-y-2.5">
              {todasCelulas.map((celula) => (
                <button
                  key={celula.id}
                  onClick={() => setSelectedCelula(celula)}
                  className="w-full text-left p-4 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10 hover:border-[#1B3B6B] transition-colors"
                >
                  <p className="font-heading text-base font-bold">{celula.nome}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Líder: {celula.lider?.nome || "Não definido"}
                  </p>
                </button>
              ))}
            </div>
          </div>
        ) : sucesso ? (
          <div className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10 p-8 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 size={36} />
            </div>
            <h2 className="font-heading text-2xl font-extrabold">Relatório Enviado!</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Presença da célula <strong>{selectedCelula.nome}</strong> registrada com{" "}
              <strong>{totalPresentes}</strong> pessoas.
            </p>
            <button
              onClick={() => navigate("/")}
              className="px-6 py-3 rounded-xl bg-[#1B3B6B] text-white text-sm font-semibold"
            >
              Ir para o App
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <h1 className="font-heading text-2xl font-extrabold">{selectedCelula.nome}</h1>
              {existingReportId && (
                <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                  Editando relatório já enviado para esta referência.
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10">
                <p className="text-xs text-slate-500">Meta</p>
                <p className="font-heading text-2xl font-extrabold mt-0.5">{meta}</p>
              </div>
              <div
                className={`p-4 rounded-2xl border ${
                  meta > 0 && totalPresentes >= meta
                    ? "bg-emerald-600 border-emerald-500 text-white"
                    : "bg-[#1B3B6B] border-[#1B3B6B] text-white"
                }`}
              >
                <p className="text-xs opacity-80">Presentes</p>
                <p className="font-heading text-2xl font-extrabold mt-0.5">{totalPresentes}</p>
              </div>
            </div>

            <div className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10 p-5 space-y-5">
              <div>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2 flex items-center gap-1.5">
                  <Users size={14} /> Marque os membros presentes
                </p>
                {membros.length === 0 ? (
                  <p className="text-xs text-slate-400">Nenhum membro cadastrado nesta célula.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {membros.map((m) => {
                      const active = selectedMembros.includes(m.nome);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            setSelectedMembros((prev) =>
                              prev.includes(m.nome)
                                ? prev.filter((x) => x !== m.nome)
                                : [...prev, m.nome]
                            )
                          }
                          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                            active
                              ? "bg-[#1B3B6B] text-white shadow-sm"
                              : "bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200"
                          }`}
                        >
                          {getShortName(m.nome)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                  Visitantes ({visitantes.length})
                </p>
                {visitantes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2.5">
                    {visitantes.map((v, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-xs font-semibold"
                      >
                        {v}
                        <button
                          type="button"
                          onClick={() => setVisitantes((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    value={newVisitor}
                    onChange={(e) => setNewVisitor(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && newVisitor.trim()) {
                        e.preventDefault();
                        setVisitantes((prev) => [...prev, newVisitor.trim()]);
                        setNewVisitor("");
                      }
                    }}
                    placeholder="Nome do visitante..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newVisitor.trim()) {
                        setVisitantes((prev) => [...prev, newVisitor.trim()]);
                        setNewVisitor("");
                      }
                    }}
                    className="px-3.5 rounded-xl bg-slate-900 dark:bg-white/10 text-white"
                  >
                    <Plus size={18} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1">
                    <Sparkles size={12} /> Decisões
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={decisoes}
                    onChange={(e) => setDecisoes(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-bold"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Observações
                  </label>
                  <input
                    value={observacoes}
                    onChange={(e) => setObservacoes(e.target.value)}
                    placeholder="Opcional..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm"
                  />
                </div>
              </div>

              <button
                disabled={enviando || totalPresentes === 0}
                onClick={handleSubmit}
                className="w-full py-3.5 rounded-xl bg-[#1B3B6B] hover:bg-[#152f57] text-white font-semibold text-sm disabled:opacity-40 flex items-center justify-center gap-2"
              >
                {enviando ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  `Enviar Relatório (${totalPresentes})`
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
