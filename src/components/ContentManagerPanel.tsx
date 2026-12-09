import React, { useState, useEffect, useCallback } from "react";
import {
  BookHeart,
  FileText,
  Upload,
  Trash2,
  Loader2,
  Mic,
  Plus,
  CheckCircle2,
} from "lucide-react";
import { supabase, type KefelDevocional, type KefelEstudo } from "@/lib/supabase";
import { BIBLE_BOOKS } from "@/data/bible";
import { useAuth } from "@/context/AuthContext";

export function ContentManagerPanel() {
  const { user, showToast } = useAuth();
  const [subTab, setSubTab] = useState<"devocional" | "estudo">("devocional");

  // Devocional state
  const [devocionais, setDevocionais] = useState<KefelDevocional[]>([]);
  const [devTitulo, setDevTitulo] = useState("");
  const [devConteudo, setDevConteudo] = useState("");
  const [devBookId, setDevBookId] = useState("");
  const [devCap, setDevCap] = useState("");
  const [devRef, setDevRef] = useState("");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [savingDev, setSavingDev] = useState(false);

  // Estudo da Célula state
  const [estudos, setEstudos] = useState<KefelEstudo[]>([]);
  const [estTitulo, setEstTitulo] = useState("");
  const [estSemana, setEstSemana] = useState("");
  const [estBookId, setEstBookId] = useState("");
  const [estCap, setEstCap] = useState("");
  const [estRef, setEstRef] = useState("");
  const [estResumo, setEstResumo] = useState("");
  const [estPerguntas, setEstPerguntas] = useState("");
  const [estAviso, setEstAviso] = useState("");
  const [savingEst, setSavingEst] = useState(false);

  const loadContent = useCallback(async () => {
    const [dRes, eRes] = await Promise.all([
      supabase
        .from("kefel_devocionais")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(15),
      supabase
        .from("kefel_estudos")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(15),
    ]);
    if (!dRes.error) setDevocionais((dRes.data || []) as KefelDevocional[]);
    if (!eRes.error) setEstudos((eRes.data || []) as KefelEstudo[]);
  }, []);

  useEffect(() => {
    loadContent();
  }, [loadContent]);

  const handlePublishDevocional = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !devTitulo.trim() || !devConteudo.trim() || savingDev) return;
    setSavingDev(true);
    try {
      let audioUrl: string | null = null;
      if (audioFile) {
        const ext = audioFile.name.split(".").pop() || "mp3";
        const path = `devocionais/${Date.now()}.${ext}`;
        const { data: upData, error: upErr } = await supabase.storage
          .from("lesson-audios")
          .upload(path, audioFile, { upsert: true });
        if (upErr) throw upErr;
        const { data: pub } = supabase.storage.from("lesson-audios").getPublicUrl(upData.path);
        audioUrl = pub.publicUrl;
      }

      const book = BIBLE_BOOKS.find((b) => b.id === devBookId);
      const refFinal = devRef.trim() || (book && devCap ? `${book.nome} ${devCap}` : null);

      const { error } = await supabase.from("kefel_devocionais").insert({
        titulo: devTitulo.trim(),
        conteudo: devConteudo.trim(),
        referencia: refFinal,
        book_id: devBookId || null,
        capitulo: devCap ? parseInt(devCap, 10) : null,
        audio_url: audioUrl,
        criado_por: user.id,
      });
      if (error) throw error;

      showToast("Devocional publicado na Home!");
      setDevTitulo("");
      setDevConteudo("");
      setDevBookId("");
      setDevCap("");
      setDevRef("");
      setAudioFile(null);
      await loadContent();
    } catch (err: any) {
      showToast("Erro ao publicar devocional: " + (err?.message || ""), "error");
    } finally {
      setSavingDev(false);
    }
  };

  const handlePublishEstudo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !estTitulo.trim() || !estResumo.trim() || savingEst) return;
    setSavingEst(true);
    try {
      const perguntasArr = estPerguntas
        .split("\n")
        .map((q) => q.trim())
        .filter(Boolean);

      const book = BIBLE_BOOKS.find((b) => b.id === estBookId);
      const refFinal = estRef.trim() || (book && estCap ? `${book.nome} ${estCap}` : null);

      // Desativa estudos antigos para destacar este como o estudo da semana
      await supabase.from("kefel_estudos").update({ ativo: false }).eq("ativo", true);

      const { error } = await supabase.from("kefel_estudos").insert({
        titulo: estTitulo.trim(),
        semana_label: estSemana.trim() || "Estudo desta Semana",
        referencia: refFinal,
        book_id: estBookId || null,
        capitulo: estCap ? parseInt(estCap, 10) : null,
        resumo: estResumo.trim(),
        perguntas: perguntasArr,
        aviso: estAviso.trim() || null,
        ativo: true,
        criado_por: user.id,
      });
      if (error) throw error;

      showToast("Estudo da Célula publicado para toda a igreja!");
      setEstTitulo("");
      setEstSemana("");
      setEstBookId("");
      setEstCap("");
      setEstRef("");
      setEstResumo("");
      setEstPerguntas("");
      setEstAviso("");
      await loadContent();
    } catch (err: any) {
      showToast("Erro ao publicar estudo: " + (err?.message || ""), "error");
    } finally {
      setSavingEst(false);
    }
  };

  const handleDeleteDev = async (id: string) => {
    if (!window.confirm("Excluir este devocional?")) return;
    await supabase.from("kefel_devocionais").delete().eq("id", id);
    setDevocionais((prev) => prev.filter((d) => d.id !== id));
    showToast("Devocional removido.", "info");
  };

  const handleDeleteEst = async (id: string) => {
    if (!window.confirm("Excluir este estudo?")) return;
    await supabase.from("kefel_estudos").delete().eq("id", id);
    setEstudos((prev) => prev.filter((e) => e.id !== id));
    showToast("Estudo removido.", "info");
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-200/70 dark:bg-white/5 max-w-md">
        <button
          onClick={() => setSubTab("devocional")}
          className={`py-2.5 text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition-all ${
            subTab === "devocional"
              ? "bg-white dark:bg-[#1B3B6B] text-slate-900 dark:text-white shadow-sm"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <BookHeart size={14} /> Devocional Diário
        </button>
        <button
          onClick={() => setSubTab("estudo")}
          className={`py-2.5 text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 transition-all ${
            subTab === "estudo"
              ? "bg-white dark:bg-[#1B3B6B] text-slate-900 dark:text-white shadow-sm"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <FileText size={14} /> Estudo da Célula
        </button>
      </div>

      {subTab === "devocional" ? (
        <div className="space-y-6">
          <form onSubmit={handlePublishDevocional} className="card-premium rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
              Publicar Devocional / Reflexão do Pastor
            </h2>

            <input
              required
              value={devTitulo}
              onChange={(e) => setDevTitulo(e.target.value)}
              placeholder="Título da reflexão (ex: A paz que excede todo entendimento)"
              className="w-full px-3.5 py-2.5 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={devBookId}
                onChange={(e) => setDevBookId(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
              >
                <option value="">Livro base (opcional)</option>
                {BIBLE_BOOKS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nome}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={devCap}
                onChange={(e) => setDevCap(e.target.value)}
                placeholder="Capítulo (ex: 4)"
                className="px-3.5 py-2.5 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
              />
              <input
                value={devRef}
                onChange={(e) => setDevRef(e.target.value)}
                placeholder="Referência (ex: Filipenses 4:6-7)"
                className="px-3.5 py-2.5 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
              />
            </div>

            <textarea
              required
              rows={4}
              value={devConteudo}
              onChange={(e) => setDevConteudo(e.target.value)}
              placeholder="Escreva a mensagem devocional de hoje..."
              className="w-full px-3.5 py-3 rounded-xl input-premium text-sm text-slate-900 dark:text-white resize-none"
            />

            <label className="flex items-center gap-3 p-3.5 rounded-xl border border-dashed border-slate-300 dark:border-white/15 bg-slate-50/70 dark:bg-white/5 cursor-pointer hover:border-blue-400 transition-colors">
              <div className="w-9 h-9 rounded-xl bg-blue-500/15 text-[#1B3B6B] dark:text-blue-300 flex items-center justify-center shrink-0">
                {audioFile ? <Mic size={17} /> : <Upload size={17} />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                  {audioFile ? audioFile.name : "Anexar áudio curto (opcional — MP3, M4A, OGG)"}
                </p>
                <p className="text-[11px] text-slate-400">Os membros poderão ouvir direto na Home</p>
              </div>
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
              />
            </label>

            <button
              type="submit"
              disabled={savingDev}
              className="px-6 py-3 rounded-xl btn-premium text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50"
            >
              {savingDev ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              <span>Publicar Devocional</span>
            </button>
          </form>

          <div className="space-y-2.5">
            {devocionais.map((d) => (
              <div
                key={d.id}
                className="card-premium rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{d.titulo}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {d.referencia || "Reflexão"} ·{" "}
                    {new Date(d.created_at).toLocaleDateString("pt-BR")}
                    {d.audio_url ? " · 🎙️ Com áudio" : ""}
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteDev(d.id)}
                  className="p-2 rounded-xl bg-rose-500/10 text-rose-500"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <form onSubmit={handlePublishEstudo} className="card-premium rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
              Publicar Estudo / Palavra da Célula da Semana
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                required
                value={estTitulo}
                onChange={(e) => setEstTitulo(e.target.value)}
                placeholder="Título do Estudo"
                className="sm:col-span-2 px-3.5 py-2.5 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
              />
              <input
                value={estSemana}
                onChange={(e) => setEstSemana(e.target.value)}
                placeholder="Ex: Semana 2 - Dezembro"
                className="px-3.5 py-2.5 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={estBookId}
                onChange={(e) => setEstBookId(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
              >
                <option value="">Livro base (opcional)</option>
                {BIBLE_BOOKS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nome}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={estCap}
                onChange={(e) => setEstCap(e.target.value)}
                placeholder="Capítulo"
                className="px-3.5 py-2.5 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
              />
              <input
                value={estRef}
                onChange={(e) => setEstRef(e.target.value)}
                placeholder="Texto Base (ex: Atos 2:42-47)"
                className="px-3.5 py-2.5 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
              />
            </div>

            <textarea
              required
              rows={4}
              value={estResumo}
              onChange={(e) => setEstResumo(e.target.value)}
              placeholder="Resumo da palavra ministrada para compartilhar na célula..."
              className="w-full px-3.5 py-3 rounded-xl input-premium text-sm text-slate-900 dark:text-white resize-none"
            />

            <textarea
              rows={4}
              value={estPerguntas}
              onChange={(e) => setEstPerguntas(e.target.value)}
              placeholder={"Perguntas para discussão na célula (uma por linha):\n1. O que mais falou ao seu coração nesse texto?\n2. Como podemos praticar isso esta semana?"}
              className="w-full px-3.5 py-3 rounded-xl input-premium text-sm text-slate-900 dark:text-white resize-none"
            />

            <input
              value={estAviso}
              onChange={(e) => setEstAviso(e.target.value)}
              placeholder="Aviso da semana para os líderes lerem na célula (opcional)"
              className="w-full px-3.5 py-2.5 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
            />

            <button
              type="submit"
              disabled={savingEst}
              className="px-6 py-3 rounded-xl btn-premium text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50"
            >
              {savingEst ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              <span>Publicar Estudo da Semana</span>
            </button>
          </form>

          <div className="space-y-2.5">
            {estudos.map((e) => (
              <div
                key={e.id}
                className="card-premium rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{e.titulo}</p>
                    {e.ativo && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                        <CheckCircle2 size={10} /> Ativo
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {e.semana_label} · {e.referencia || "Sem referência"}
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteEst(e.id)}
                  className="p-2 rounded-xl bg-rose-500/10 text-rose-500"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
