import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Share2,
  Copy,
  CopyCheck,
  Loader2,
  ChevronDown,
  ChevronUp,
  Pencil,
  X,
  Users,
  CheckCircle2,
  Clock,
  Sparkles,
  Plus,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

function buildReferenceOptions(tipo: "celula" | "culto" | "evento", currentRef: string) {
  const opts: string[] = [];
  const now = new Date();
  const year = now.getFullYear();

  if (tipo === "celula") {
    for (let mOffset = -2; mOffset <= 1; mOffset++) {
      const target = new Date(year, now.getMonth() + mOffset, 1);
      const monthName = target.toLocaleDateString("pt-BR", { month: "long" });
      const cap = monthName.charAt(0).toUpperCase() + monthName.slice(1);
      const y = target.getFullYear();
      for (let w = 1; w <= 5; w++) {
        opts.push(`Semana ${w} - ${cap} ${y}`);
      }
    }
  } else if (tipo === "culto") {
    const sunday = new Date(now);
    sunday.setDate(sunday.getDate() - sunday.getDay() - 10 * 7);
    for (let i = 0; i < 15; i++) {
      opts.push(
        `Culto de Domingo - ${sunday.toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        })}`
      );
      sunday.setDate(sunday.getDate() + 7);
    }
  }

  if (currentRef && !opts.includes(currentRef) && tipo !== "evento") {
    opts.unshift(currentRef);
  }
  return opts;
}

function getDefaultRef(tipo: "celula" | "culto" | "evento") {
  const now = new Date();
  if (tipo === "celula") {
    const w = Math.ceil(now.getDate() / 7);
    const m = now.toLocaleDateString("pt-BR", { month: "long" });
    return `Semana ${w} - ${m.charAt(0).toUpperCase() + m.slice(1)} ${now.getFullYear()}`;
  }
  if (tipo === "culto") {
    const sunday = new Date(now);
    sunday.setDate(sunday.getDate() - sunday.getDay());
    return `Culto de Domingo - ${sunday.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    })}`;
  }
  return "";
}

export function AdminReports({ embedded = false }: { embedded?: boolean }) {
  const { user, showToast } = useAuth();
  const isMaster = user?.role === "master";

  const [allRelatorios, setAllRelatorios] = useState<any[]>([]);
  const [celulas, setCelulas] = useState<any[]>([]);
  const [allProfiles, setAllProfiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [tipo, setTipo] = useState<"celula" | "culto" | "evento">("celula");
  const [refName, setRefName] = useState(() => getDefaultRef("celula"));
  const [generatedLink, setGeneratedLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [expandedCell, setExpandedCell] = useState<string | null>(null);

  // Modal de edição / preenchimento rápido dentro do painel
  const [editingCell, setEditingCell] = useState<any | null>(null);
  const [selectedNames, setSelectedNames] = useState<string[]>([]);
  const [visitors, setVisitors] = useState<string[]>([]);
  const [newVisitor, setNewVisitor] = useState("");
  const [decisoes, setDecisoes] = useState(0);
  const [observacoes, setObservacoes] = useState("");
  const [saving, setSaving] = useState(false);

  const referenceOptions = useMemo(() => buildReferenceOptions(tipo, refName), [tipo, refName]);

  useEffect(() => {
    setRefName(getDefaultRef(tipo));
    setGeneratedLink("");
  }, [tipo]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [relRes, celRes, profRes] = await Promise.all([
      supabase
        .from("kefel_relatorios")
        .select("*, kefel_celulas(nome), lider:lider_id(nome)")
        .order("created_at", { ascending: false })
        .limit(1500),
      supabase.from("kefel_celulas").select("*, lider:lider_id(nome)").order("nome", { ascending: true }),
      supabase.from("kefel_profiles").select("id, nome, celula_id, role"),
    ]);

    setAllRelatorios(relRes.data || []);
    setCelulas(celRes.data || []);
    setAllProfiles(profRes.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (user?.role === "master" || user?.role === "lider") {
      fetchData();
    }
  }, [user?.role, fetchData]);

  const formattedRef = refName.trim().replace(/\s+/g, "_");
  // Compatibilidade com referências antigas sem ano
  const legacyRef = refName
    .trim()
    .replace(/\s+\d{4}$/, "")
    .replace(/\/\d{4}$/, "")
    .replace(/\s+/g, "_");

  const visibleCells = useMemo(() => {
    if (isMaster) return celulas;
    return celulas.filter((c) => c.lider_id === user?.id || c.id === user?.celula_id);
  }, [celulas, isMaster, user?.id, user?.celula_id]);

  const currentReports = useMemo(() => {
    return visibleCells.map((celula) => {
      const report = allRelatorios.find(
        (r) =>
          r.celula_id === celula.id &&
          r.tipo === tipo &&
          (r.referencia === formattedRef || r.referencia === legacyRef)
      );
      const cellMembers = allProfiles.filter((p) => p.celula_id === celula.id);
      const meta =
        report?.meta_exigida ||
        (tipo === "celula"
          ? celula.meta_celula
          : tipo === "culto"
          ? celula.meta_culto
          : celula.meta_evento) ||
        0;

      return {
        celula,
        report,
        cellMembers,
        presentes: report ? report.presentes : 0,
        visitantes: report?.visitantes || 0,
        decisoes: report?.decisoes || 0,
        observacoes: report?.observacoes || "",
        presentes_nomes: Array.isArray(report?.presentes_nomes) ? report.presentes_nomes : [],
        meta_exigida: meta,
        enviado: Boolean(report),
      };
    });
  }, [visibleCells, allRelatorios, allProfiles, tipo, formattedRef, legacyRef]);

  if (user?.role !== "master" && user?.role !== "lider") {
    return (
      <div className="p-10 text-center text-sm font-semibold text-slate-400">
        Acesso restrito a líderes e discipuladores.
      </div>
    );
  }

  const totalPresentes = currentReports.reduce((acc, r) => acc + r.presentes, 0);
  const totalVisitantes = currentReports.reduce((acc, r) => acc + r.visitantes, 0);
  const totalDecisoes = currentReports.reduce((acc, r) => acc + r.decisoes, 0);
  const sentCount = currentReports.filter((r) => r.enviado).length;

  const openFillModal = (row: (typeof currentReports)[number]) => {
    const memberNames = new Set(row.cellMembers.map((m: any) => m.nome));
    const existingNames: string[] = row.presentes_nomes || [];
    setEditingCell(row);
    setSelectedNames(existingNames.filter((n) => memberNames.has(n)));
    setVisitors(existingNames.filter((n) => !memberNames.has(n)));
    setNewVisitor("");
    setDecisoes(row.decisoes || 0);
    setObservacoes(row.observacoes || "");
  };

  const handleSaveReport = async () => {
    if (!editingCell || !user) return;
    if (!refName.trim()) {
      showToast("Informe uma referência válida.", "error");
      return;
    }

    const allPresentNames = [...selectedNames, ...visitors];
    const total = allPresentNames.length;
    if (total === 0) {
      showToast("Marque pelo menos uma pessoa presente.", "error");
      return;
    }

    setSaving(true);
    try {
      // Remove relatório anterior da mesma célula + tipo + referência (por celula_id!)
      if (editingCell.report?.id) {
        await supabase.from("kefel_relatorios").delete().eq("id", editingCell.report.id);
      } else {
        await supabase
          .from("kefel_relatorios")
          .delete()
          .eq("celula_id", editingCell.celula.id)
          .eq("tipo", tipo)
          .eq("referencia", formattedRef);
      }

      const { error } = await supabase.from("kefel_relatorios").insert({
        celula_id: editingCell.celula.id,
        lider_id: editingCell.celula.lider_id || user.id,
        tipo,
        presentes: total,
        visitantes: visitors.length,
        decisoes: Number(decisoes) || 0,
        observacoes: observacoes.trim() || null,
        presentes_nomes: allPresentNames,
        data: new Date().toISOString().split("T")[0],
        referencia: formattedRef,
        meta_exigida: editingCell.meta_exigida || 0,
      });

      if (error) throw error;
      showToast("Relatório salvo com sucesso!");
      setEditingCell(null);
      await fetchData();
    } catch (err: any) {
      showToast("Erro ao salvar relatório: " + (err?.message || ""), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateLink = () => {
    if (!refName.trim()) {
      showToast("Digite uma referência válida.", "error");
      return;
    }
    const link = `${window.location.origin}/relatorio/${tipo}?ref=${encodeURIComponent(formattedRef)}`;
    setGeneratedLink(link);
    setCopied(false);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(generatedLink);
    setCopied(true);
    showToast("Link copiado!", "info");
    setTimeout(() => setCopied(false), 2000);
  };

  const getShortName = (name: string) => {
    const parts = (name || "").trim().split(/\s+/);
    return parts.length > 1 ? `${parts[0]} ${parts[1]}` : parts[0] || "";
  };

  const handleShareWhatsApp = () => {
    const title =
      tipo === "celula"
        ? "RELATÓRIO DE CÉLULAS"
        : tipo === "culto"
        ? "RELATÓRIO DO CULTO"
        : "RELATÓRIO DE EVENTO";

    let totalMembros = 0;
    let totalMembrosPresentes = 0;
    let totalAusentes = 0;

    const lines: string[] = [];

    currentReports.forEach((r) => {
      if (!r.enviado) return;
      const presentSet = new Set(r.presentes_nomes.map((n: string) => n.trim().toLowerCase()));
      const membrosPresentes = r.cellMembers.filter((m: any) =>
        presentSet.has((m.nome || "").trim().toLowerCase())
      );
      const ausentes = r.cellMembers.filter(
        (m: any) => !presentSet.has((m.nome || "").trim().toLowerCase())
      );

      totalMembros += r.cellMembers.length;
      totalMembrosPresentes += membrosPresentes.length;
      totalAusentes += ausentes.length;

      const pct =
        r.cellMembers.length > 0
          ? Math.round((membrosPresentes.length / r.cellMembers.length) * 100)
          : 100;

      const lider = getShortName(r.celula.lider?.nome || "Sem Líder").toUpperCase();
      lines.push(
        `*${r.celula.nome.toUpperCase()} (${lider}) — ${r.presentes} presentes (${pct}% membros)*${
          pct >= 100 ? " 🔥" : ""
        }`
      );
      lines.push(`✅ ${r.presentes_nomes.map(getShortName).join(", ")}`);
      if (ausentes.length > 0) {
        lines.push(`❌ Ausentes: ${ausentes.map((a: any) => getShortName(a.nome)).join(", ")}`);
      } else {
        lines.push(`🎉 Todos os membros presentes!`);
      }
      if (r.visitantes > 0) lines.push(`👋 Visitantes: ${r.visitantes}`);
      if (r.decisoes > 0) lines.push(`🙌 Decisões: ${r.decisoes}`);
      lines.push("");
    });

    const redePct = totalMembros > 0 ? Math.round((totalMembrosPresentes / totalMembros) * 100) : 0;

    const msg = [
      `*📊 ${title}*`,
      `📅 *${refName}*`,
      ``,
      `👥 *Total de presentes:* ${totalPresentes} (${redePct}% dos membros)`,
      `👋 *Visitantes:* ${totalVisitantes} · 🙌 *Decisões:* ${totalDecisoes}`,
      `📋 *Células enviadas:* ${sentCount}/${currentReports.length}`,
      ``,
      `━━━━━━━━━━━━`,
      ``,
      ...lines,
      `━━━━━━━━━━━━`,
      `⚠️ *Ausências registradas:* ${totalAusentes}`,
      `Líderes, vamos cuidar e acompanhar cada pessoa que faltou. ❤️`,
    ].join("\n");

    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, "_blank");
  };

  return (
    <div className={embedded ? "space-y-5" : "max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-5"}>
      {/* Configuração + Link Rápido */}
      <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="grid grid-cols-3 p-1 rounded-xl bg-slate-100 dark:bg-white/5 sm:w-72">
            {(["celula", "culto", "evento"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTipo(t)}
                className={`py-2 text-xs font-semibold rounded-lg capitalize transition-all ${
                  tipo === t
                    ? "bg-white dark:bg-[#1B3B6B] text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {t === "celula" ? "Célula" : t === "culto" ? "Culto" : "Evento"}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {isMaster && (
              <button
                onClick={handleGenerateLink}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
              >
                Link de Preenchimento
              </button>
            )}
            <button
              onClick={handleShareWhatsApp}
              disabled={sentCount === 0}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 transition-colors"
            >
              <Share2 size={14} /> WhatsApp
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
            Referência ({tipo === "evento" ? "Nome do evento" : "Semana / Domingo"})
          </label>
          {tipo === "evento" ? (
            <input
              value={refName}
              onChange={(e) => setRefName(e.target.value)}
              placeholder="Ex: Vigília de Jovens 2026"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
          ) : (
            <select
              value={refName}
              onChange={(e) => setRefName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            >
              {referenceOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          )}
        </div>

        {generatedLink && (
          <div className="p-3 rounded-xl bg-slate-900 text-white flex items-center justify-between gap-3">
            <span className="text-xs truncate opacity-90">{generatedLink}</span>
            <button
              onClick={handleCopyLink}
              className="p-2 rounded-lg bg-white/15 hover:bg-white/25 shrink-0"
            >
              {copied ? <CopyCheck size={15} className="text-emerald-400" /> : <Copy size={15} />}
            </button>
          </div>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Presentes</p>
          <p className="font-heading text-2xl font-extrabold text-[#1B3B6B] dark:text-blue-400 mt-1">
            {totalPresentes}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Visitantes</p>
          <p className="font-heading text-2xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-1">
            {totalVisitantes}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Decisões</p>
          <p className="font-heading text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">
            {totalDecisoes}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Enviados</p>
          <p className="font-heading text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
            {sentCount}/{currentReports.length}
          </p>
        </div>
      </div>

      {/* Lista de Células */}
      <div className="space-y-2.5">
        {loading ? (
          <div className="py-12 flex justify-center">
            <Loader2 className="animate-spin text-[#1B3B6B]" />
          </div>
        ) : currentReports.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10 p-8 text-center text-sm text-slate-500">
            Nenhuma célula encontrada para o seu perfil.
          </div>
        ) : (
          currentReports.map((row) => {
            const isExpanded = expandedCell === row.celula.id;
            const meta = row.meta_exigida;
            const hitGoal = row.enviado && meta > 0 && row.presentes >= meta;

            return (
              <div
                key={row.celula.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  !row.enviado
                    ? "bg-white dark:bg-[#111827] border-dashed border-slate-300 dark:border-white/15"
                    : hitGoal
                    ? "bg-emerald-50/50 dark:bg-emerald-500/5 border-emerald-200 dark:border-emerald-500/25"
                    : "bg-white dark:bg-[#111827] border-slate-200/80 dark:border-white/10"
                }`}
              >
                <div
                  className="flex items-center justify-between gap-3 cursor-pointer"
                  onClick={() => setExpandedCell(isExpanded ? null : row.celula.id)}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-heading text-sm font-bold text-slate-900 dark:text-white truncate">
                        {row.celula.nome}
                      </p>
                      {row.enviado ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 size={11} /> Enviado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400">
                          <Clock size={11} /> Pendente
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Líder: {row.celula.lider?.nome || "Não definido"} · Meta: {meta}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-heading text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                      {row.presentes}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openFillModal(row);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#1B3B6B] hover:bg-[#152f57] text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Pencil size={12} /> {row.enviado ? "Editar" : "Preencher"}
                    </button>
                    {row.presentes_nomes.length > 0 &&
                      (isExpanded ? (
                        <ChevronUp size={16} className="text-slate-400" />
                      ) : (
                        <ChevronDown size={16} className="text-slate-400" />
                      ))}
                  </div>
                </div>

                {isExpanded && row.enviado && (
                  <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-white/10 space-y-2.5">
                    {row.presentes_nomes.length > 0 && (
                      <div>
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                          Presentes ({row.presentes_nomes.length}):
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {row.presentes_nomes.map((n: string, i: number) => (
                            <span
                              key={i}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 text-xs font-medium text-slate-700 dark:text-slate-200"
                            >
                              {n}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {row.observacoes && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-white/5 p-3 rounded-xl">
                        <strong>Obs.:</strong> {row.observacoes}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Modal Preencher / Editar Relatório */}
      {editingCell && (
        <div
          className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditingCell(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#111827] w-full max-w-lg max-h-[88dvh] rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
              <div>
                <h3 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                  {editingCell.celula.nome}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {refName} · Total selecionado: {selectedNames.length + visitors.length}
                </p>
              </div>
              <button
                onClick={() => setEditingCell(null)}
                className="p-2 rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {/* Lista de membros da célula */}
              <div>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2 flex items-center gap-1.5">
                  <Users size={14} /> Toque nos membros presentes
                </p>
                {editingCell.cellMembers.length === 0 ? (
                  <p className="text-xs text-slate-400">Nenhum membro cadastrado nesta célula ainda.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {editingCell.cellMembers.map((m: any) => {
                      const active = selectedNames.includes(m.nome);
                      return (
                        <button
                          type="button"
                          key={m.id}
                          onClick={() =>
                            setSelectedNames((prev) =>
                              prev.includes(m.nome)
                                ? prev.filter((x) => x !== m.nome)
                                : [...prev, m.nome]
                            )
                          }
                          className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                            active
                              ? "bg-[#1B3B6B] text-white shadow-sm"
                              : "bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {getShortName(m.nome)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Visitantes */}
              <div>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                  Visitantes ({visitors.length})
                </p>
                {visitors.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2.5">
                    {visitors.map((v, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-xs font-semibold"
                      >
                        {v}
                        <button
                          type="button"
                          onClick={() => setVisitors((prev) => prev.filter((_, idx) => idx !== i))}
                          className="opacity-70 hover:opacity-100"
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
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (newVisitor.trim()) {
                          setVisitors((prev) => [...prev, newVisitor.trim()]);
                          setNewVisitor("");
                        }
                      }
                    }}
                    placeholder="Nome do visitante..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newVisitor.trim()) {
                        setVisitors((prev) => [...prev, newVisitor.trim()]);
                        setNewVisitor("");
                      }
                    }}
                    className="px-3.5 rounded-xl bg-slate-900 dark:bg-white/10 text-white"
                  >
                    <Plus size={18} />
                  </button>
                </div>
              </div>

              {/* Decisões e Observações */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1">
                    <Sparkles size={12} /> Decisões
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={decisoes}
                    onChange={(e) => setDecisoes(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-bold text-slate-900 dark:text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Observações / Testemunhos
                  </label>
                  <input
                    value={observacoes}
                    onChange={(e) => setObservacoes(e.target.value)}
                    placeholder="Opcional..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <button
                onClick={handleSaveReport}
                disabled={saving || selectedNames.length + visitors.length === 0}
                className="w-full py-3.5 rounded-xl bg-[#1B3B6B] hover:bg-[#152f57] text-white font-semibold text-sm disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {saving ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  `Salvar Relatório (${selectedNames.length + visitors.length})`
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
