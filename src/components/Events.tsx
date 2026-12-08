import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Plus,
  Calendar,
  MapPin,
  Clock,
  X,
  Camera,
  Loader2,
  Image as ImageIcon,
  Trash2,
  QrCode,
  AlertCircle,
  Users,
  CheckCircle2,
  Share2,
  Pencil,
  Copy,
} from "lucide-react";
import { supabase, type KefelEvento } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

type EventTab = "proximos" | "inscritos" | "passados";

export default function Events() {
  const { user, showToast } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [eventos, setEventos] = useState<KefelEvento[]>([]);
  const [celulasRepo, setCelulasRepo] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<EventTab>("proximos");
  const [busyEventId, setBusyEventId] = useState<string | null>(null);

  // Modal de inscritos (Líder / Master)
  const [showInscriptions, setShowInscriptions] = useState<string | null>(null);
  const [inscribedUsers, setInscribedUsers] = useState<any[]>([]);
  const [loadingInsc, setLoadingInsc] = useState(false);
  const [reportTab, setReportTab] = useState<"participants" | "ranking">("participants");

  // Modal Criar/Editar Evento
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [data, setData] = useState("");
  const [hora, setHora] = useState("");
  const [endereco, setEndereco] = useState("");
  const [preco, setPreco] = useState(0);
  const [tipo, setTipo] = useState<"gratuito" | "pago" | "cota">("gratuito");
  const [pixKey, setPixKey] = useState("");
  const [cotaDesc, setCotaDesc] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [bannerPosY, setBannerPosY] = useState(50);

  const isLeaderOrMaster = user?.role === "master" || user?.role === "lider";

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    const [evRes, celRes] = await Promise.all([
      supabase
        .from("kefel_eventos")
        .select("*, kefel_eventos_inscritos(id, user_id)")
        .order("data_hora", { ascending: true }),
      supabase.from("kefel_celulas").select("id, nome, imagem_url"),
    ]);

    if (!evRes.error) setEventos((evRes.data || []) as KefelEvento[]);
    if (!celRes.error) setCelulasRepo(celRes.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  // Suporta deep-link /eventos?id=...
  useEffect(() => {
    const id = searchParams.get("id") || searchParams.get("evento");
    if (id && eventos.length > 0) {
      const el = document.getElementById(`event-${id}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        setSearchParams({}, { replace: true });
      }
    }
  }, [searchParams, eventos, setSearchParams]);

  // Busca inscritos em 1 única query .in() (sem N+1!)
  async function fetchInscriptions(eventId: string) {
    setLoadingInsc(true);
    try {
      const { data: rows, error } = await supabase
        .from("kefel_eventos_inscritos")
        .select("id, confirmado_em, created_at, user_id")
        .eq("evento_id", eventId);

      if (error) throw error;
      const list = (rows || []) as any[];
      const userIds = Array.from(new Set(list.map((i) => i.user_id).filter(Boolean)));

      let profilesMap: Record<string, any> = {};
      if (userIds.length > 0) {
        const { data: profs } = await supabase
          .from("kefel_profiles")
          .select("id, nome, avatar_url, celula_id")
          .in("id", userIds);

        (profs || []).forEach((p: any) => {
          profilesMap[p.id] = p;
        });
      }

      setInscribedUsers(
        list.map((insc) => ({
          ...insc,
          kefel_profiles: profilesMap[insc.user_id] || null,
        }))
      );
    } catch (err) {
      console.error("Erro ao buscar inscritos:", err);
      showToast("Erro ao carregar inscritos.", "error");
    } finally {
      setLoadingInsc(false);
    }
  }

  const handleToggleInscription = async (event: KefelEvento, isInscribed: boolean) => {
    if (!user || busyEventId) return;
    setBusyEventId(event.id);
    try {
      if (isInscribed) {
        if (!window.confirm(`Deseja cancelar sua inscrição em "${event.titulo}"?`)) {
          setBusyEventId(null);
          return;
        }
        const { error } = await supabase
          .from("kefel_eventos_inscritos")
          .delete()
          .eq("evento_id", event.id)
          .eq("user_id", user.id);
        if (error) throw error;
        showToast("Inscrição cancelada.", "info");
      } else {
        const { error } = await supabase
          .from("kefel_eventos_inscritos")
          .insert({ evento_id: event.id, user_id: user.id });
        if (error) throw error;
        showToast("Presença confirmada!");
      }
      await fetchEvents();
    } catch (err: any) {
      showToast("Erro ao atualizar inscrição: " + (err?.message || ""), "error");
    } finally {
      setBusyEventId(null);
    }
  };

  const handleShareEvent = (event: KefelEvento) => {
    const d = new Date(event.data_hora);
    const dataFormatada = d.toLocaleDateString("pt-BR");
    const horaFormatada = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    const valorStr =
      event.tipo === "pago" && event.preco > 0
        ? `Valor: R$ ${Number(event.preco).toFixed(2)}`
        : event.tipo === "cota"
        ? `Cota: ${event.cota_desc || "Ver detalhes no app"}`
        : "GRATUITO";
    const url = `${window.location.origin}/eventos?id=${event.id}`;
    const shareText = `*${event.titulo}*\n\nData: ${dataFormatada}\nHorário: ${horaFormatada}\nLocal: ${event.endereco}\n${valorStr}\n\nConfirme sua presença pelo app Kefel:`;

    if (navigator.share) {
      navigator.share({ title: event.titulo, text: shareText, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(`${shareText}\n${url}`);
      showToast("Convite copiado para compartilhar!", "info");
    }
  };

  const handleExportToWhatsApp = () => {
    if (inscribedUsers.length === 0) {
      showToast("Ninguém inscrito ainda.", "info");
      return;
    }
    const event = eventos.find((e) => e.id === showInscriptions);
    if (!event) return;

    let text = `*RELATÓRIO DE INSCRIÇÕES*\n*Evento:* ${event.titulo}\n*Total:* ${inscribedUsers.length} inscritos\n────────────────────\n\n`;
    const celIds = Array.from(new Set(inscribedUsers.map((i) => i.kefel_profiles?.celula_id || "sem-celula")));

    celIds.forEach((celId) => {
      const celName = celulasRepo.find((c) => c.id === celId)?.nome || "Sem Célula / Visitantes";
      const members = inscribedUsers.filter((i) => (i.kefel_profiles?.celula_id || "sem-celula") === celId);
      text += `*${celName}* (${members.length})\n`;
      members.forEach((insc, idx) => {
        text += `  ${idx + 1}. ${insc.kefel_profiles?.nome || "Membro"}\n`;
      });
      text += `\n`;
    });

    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, "_blank");
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Deseja realmente excluir este evento?")) return;
    const { error } = await supabase.from("kefel_eventos").delete().eq("id", id);
    if (!error) {
      showToast("Evento excluído.");
      fetchEvents();
    } else {
      showToast("Erro ao excluir evento.", "error");
    }
  };

  const resetForm = () => {
    setTitulo("");
    setDescricao("");
    setData("");
    setHora("");
    setEndereco("");
    setPreco(0);
    setTipo("gratuito");
    setPixKey("");
    setCotaDesc("");
    setImageFile(null);
    setImagePreview(null);
    setImageUrl("");
    setBannerPosY(50);
    setEditId(null);
  };

  const handleEdit = (event: KefelEvento) => {
    const d = new Date(event.data_hora);
    const localDate = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    setEditId(event.id);
    setTitulo(event.titulo);
    setDescricao(event.descricao || "");
    setData(localDate.toISOString().slice(0, 10));
    setHora(localDate.toISOString().slice(11, 16));
    setEndereco(event.endereco);
    setPreco(event.preco || 0);
    setTipo(event.tipo);
    setPixKey(event.pix_key || "");
    setCotaDesc(event.cota_desc || "");
    setImageUrl(event.imagem_url || "");
    setBannerPosY(event.banner_pos_y || 50);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);

    try {
      let finalImageUrl = imageUrl;
      if (imageFile) {
        const ext = imageFile.name.split(".").pop();
        const fileName = `event_${Date.now()}.${ext}`;
        const { data: upData, error: upErr } = await supabase.storage
          .from("kefel-eventos")
          .upload(fileName, imageFile, { upsert: true });
        if (upErr) throw upErr;
        const { data: urlData } = supabase.storage.from("kefel-eventos").getPublicUrl(upData.path);
        finalImageUrl = urlData.publicUrl;
      }

      const payload = {
        titulo: titulo.trim(),
        descricao: descricao.trim(),
        data_hora: new Date(`${data}T${hora}`).toISOString(),
        endereco: endereco.trim(),
        preco: tipo === "pago" ? Number(preco) || 0 : 0,
        tipo,
        pix_key: tipo === "pago" ? pixKey.trim() || null : null,
        cota_desc: tipo === "cota" ? cotaDesc.trim() || null : null,
        imagem_url: finalImageUrl || null,
        banner_pos_y: bannerPosY,
        criado_por: user.id,
      };

      if (editId) {
        const { error } = await supabase.from("kefel_eventos").update(payload).eq("id", editId);
        if (error) throw error;
        showToast("Evento atualizado!");
      } else {
        const { error } = await supabase.from("kefel_eventos").insert(payload);
        if (error) throw error;
        showToast("Evento publicado na agenda!");
      }

      setShowForm(false);
      resetForm();
      await fetchEvents();
    } catch (err: any) {
      showToast("Erro ao salvar evento: " + (err?.message || ""), "error");
    } finally {
      setSaving(false);
    }
  };

  const now = new Date();
  const filteredEventos = eventos.filter((ev) => {
    const isPast = new Date(ev.data_hora) < now;
    const isMine = ev.kefel_eventos_inscritos?.some((i) => i.user_id === user?.id);
    if (activeTab === "proximos") return !isPast;
    if (activeTab === "inscritos") return Boolean(isMine);
    return isPast;
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Eventos do Discipulado
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Confira a programação e garanta sua inscrição.
          </p>
        </div>

        {isLeaderOrMaster && (
          <button
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1B3B6B] hover:bg-[#152f57] text-white font-semibold text-sm shadow-sm active:scale-95 transition-all shrink-0"
          >
            <Plus size={17} />
            <span>Novo Evento</span>
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 p-1 rounded-xl bg-slate-200/70 dark:bg-white/5 max-w-md">
        {(
          [
            { id: "proximos", label: "Próximos" },
            { id: "inscritos", label: "Meus Eventos" },
            { id: "passados", label: "Passados" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`py-2 text-xs font-semibold rounded-lg transition-all ${
              activeTab === t.id
                ? "bg-white dark:bg-[#1B3B6B] text-slate-900 dark:text-white shadow-sm"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="animate-spin text-[#1B3B6B] dark:text-blue-400" size={28} />
        </div>
      ) : filteredEventos.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-12 text-center space-y-2">
          <Calendar size={34} className="mx-auto text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Nenhum evento nesta aba.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredEventos.map((event) => {
            const d = new Date(event.data_hora);
            const isPast = d < now;
            const isInscribed = Boolean(
              event.kefel_eventos_inscritos?.some((i) => i.user_id === user?.id)
            );
            const inscCount = event.kefel_eventos_inscritos?.length || 0;
            const canEdit = user?.role === "master" || user?.id === event.criado_por;

            return (
              <div
                id={`event-${event.id}`}
                key={event.id}
                className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 overflow-hidden shadow-sm flex flex-col"
              >
                {/* Banner */}
                <div className="relative h-44 bg-slate-100 dark:bg-white/5 overflow-hidden">
                  {event.imagem_url ? (
                    <img
                      src={event.imagem_url}
                      alt={event.titulo}
                      className="w-full h-full object-cover"
                      style={{ objectPosition: `center ${event.banner_pos_y || 50}%` }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#1B3B6B]/10 to-blue-500/5 text-[#1B3B6B]/30">
                      <ImageIcon size={40} />
                    </div>
                  )}

                  {/* Data Badge */}
                  <div className="absolute top-3 left-3 bg-white/95 dark:bg-slate-900/90 backdrop-blur px-3 py-1.5 rounded-xl shadow text-center min-w-[52px]">
                    <p className="text-[10px] font-bold uppercase text-[#1B3B6B] dark:text-blue-400 leading-none">
                      {d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}
                    </p>
                    <p className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                      {d.getDate()}
                    </p>
                  </div>

                  {/* Ações no topo */}
                  <div className="absolute top-3 right-3 flex items-center gap-1.5">
                    {canEdit && (
                      <>
                        <button
                          onClick={() => handleEdit(event)}
                          title="Editar evento"
                          className="p-2 rounded-xl bg-white/90 dark:bg-slate-900/85 text-slate-700 dark:text-slate-200 shadow hover:scale-105 transition-transform"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => handleDelete(event.id)}
                          title="Excluir evento"
                          className="p-2 rounded-xl bg-white/90 dark:bg-slate-900/85 text-rose-500 shadow hover:scale-105 transition-transform"
                        >
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => handleShareEvent(event)}
                      title="Compartilhar evento"
                      className="p-2 rounded-xl bg-white/90 dark:bg-slate-900/85 text-[#1B3B6B] dark:text-blue-300 shadow hover:scale-105 transition-transform"
                    >
                      <Share2 size={15} />
                    </button>
                  </div>
                </div>

                {/* Conteúdo */}
                <div className="p-5 flex-1 flex flex-col gap-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-heading text-lg font-bold text-slate-900 dark:text-white leading-snug">
                      {event.titulo}
                    </h3>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 ${
                        event.tipo === "pago"
                          ? "bg-blue-50 dark:bg-blue-500/15 text-[#1B3B6B] dark:text-blue-300"
                          : event.tipo === "cota"
                          ? "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {event.tipo === "pago"
                        ? `R$ ${Number(event.preco || 0).toFixed(2)}`
                        : event.tipo === "cota"
                        ? "Cota"
                        : "Gratuito"}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock size={13} />
                      {d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin size={13} /> {event.endereco}
                    </span>
                  </div>

                  {event.descricao && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                      {event.descricao}
                    </p>
                  )}

                  {event.tipo === "pago" && event.pix_key && (
                    <div className="p-3 rounded-xl bg-slate-100 dark:bg-white/5 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <QrCode size={15} className="text-[#1B3B6B] dark:text-blue-400 shrink-0" />
                        <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                          Pix: {event.pix_key}
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(event.pix_key || "");
                          showToast("Chave Pix copiada!", "info");
                        }}
                        className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 shrink-0"
                      >
                        <Copy size={13} />
                      </button>
                    </div>
                  )}

                  {event.tipo === "cota" && event.cota_desc && (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                      <AlertCircle size={15} className="shrink-0 mt-0.5" />
                      <span>{event.cota_desc}</span>
                    </div>
                  )}

                  <div className="mt-auto pt-2 space-y-2">
                    {!isPast && (
                      <button
                        disabled={busyEventId === event.id}
                        onClick={() => handleToggleInscription(event, isInscribed)}
                        className={`w-full py-3 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 ${
                          isInscribed
                            ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 hover:bg-emerald-100 dark:hover:bg-emerald-500/20"
                            : "bg-[#1B3B6B] hover:bg-[#152f57] text-white shadow-sm active:scale-[0.99]"
                        }`}
                      >
                        {busyEventId === event.id ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : isInscribed ? (
                          <>
                            <CheckCircle2 size={16} /> Presença confirmada (tocar para cancelar)
                          </>
                        ) : (
                          <>
                            <Plus size={16} /> Quero Participar
                          </>
                        )}
                      </button>
                    )}

                    {isLeaderOrMaster && (
                      <button
                        onClick={() => {
                          setShowInscriptions(event.id);
                          fetchInscriptions(event.id);
                        }}
                        className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200/80 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                      >
                        <Users size={15} />
                        <span>Lista de Inscritos ({inscCount})</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Inscritos */}
      {showInscriptions && (
        <div
          className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowInscriptions(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#111827] w-full max-w-lg h-[82dvh] rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
              <div>
                <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                  Inscritos ({inscribedUsers.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {eventos.find((e) => e.id === showInscriptions)?.titulo}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportToWhatsApp}
                  className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Share2 size={14} /> WhatsApp
                </button>
                <button
                  onClick={() => setShowInscriptions(null)}
                  className="p-2 rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="px-5 pt-3">
              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-white/5">
                <button
                  onClick={() => setReportTab("participants")}
                  className={`py-2 text-xs font-semibold rounded-lg ${
                    reportTab === "participants"
                      ? "bg-white dark:bg-[#1B3B6B] text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  Por Célula
                </button>
                <button
                  onClick={() => setReportTab("ranking")}
                  className={`py-2 text-xs font-semibold rounded-lg ${
                    reportTab === "ranking"
                      ? "bg-white dark:bg-[#1B3B6B] text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  Ranking Células
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {loadingInsc ? (
                <div className="py-12 flex justify-center">
                  <Loader2 className="animate-spin text-[#1B3B6B]" />
                </div>
              ) : inscribedUsers.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-400">Ninguém inscrito ainda.</p>
              ) : reportTab === "participants" ? (
                Array.from(new Set(inscribedUsers.map((i) => i.kefel_profiles?.celula_id || "sem-celula"))).map(
                  (celId) => {
                    const celName = celulasRepo.find((c) => c.id === celId)?.nome || "Sem Célula";
                    const members = inscribedUsers.filter(
                      (i) => (i.kefel_profiles?.celula_id || "sem-celula") === celId
                    );
                    return (
                      <div key={String(celId)} className="space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300 px-1">
                          <span>{celName}</span>
                          <span>{members.length}</span>
                        </div>
                        <div className="space-y-1.5">
                          {members.map((m) => (
                            <div
                              key={m.id}
                              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5"
                            >
                              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                                {m.kefel_profiles?.nome || "Membro"}
                              </span>
                              <CheckCircle2 size={14} className="text-emerald-500" />
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }
                )
              ) : (
                <div className="space-y-2.5">
                  {(() => {
                    const counts: Record<string, { name: string; count: number }> = {};
                    inscribedUsers.forEach((insc) => {
                      const cid = insc.kefel_profiles?.celula_id || "sem-celula";
                      const cname = celulasRepo.find((c) => c.id === cid)?.nome || "Sem Célula";
                      if (!counts[cid]) counts[cid] = { name: cname, count: 0 };
                      counts[cid].count += 1;
                    });
                    return Object.entries(counts)
                      .map(([id, v]) => ({ id, ...v }))
                      .sort((a, b) => b.count - a.count)
                      .map((item, idx) => {
                        const pct = Math.round((item.count / inscribedUsers.length) * 100);
                        return (
                          <div
                            key={item.id}
                            className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/5 space-y-1.5"
                          >
                            <div className="flex items-center justify-between text-xs font-semibold">
                              <span className="text-slate-800 dark:text-slate-100">
                                {idx + 1}º · {item.name}
                              </span>
                              <span className="text-[#1B3B6B] dark:text-blue-400 font-bold">
                                {item.count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                              <div className="h-full bg-[#1B3B6B] dark:bg-blue-500" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      });
                  })()}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Criar/Editar Evento */}
      {showForm && (
        <div
          className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowForm(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#111827] w-full max-w-lg max-h-[90dvh] rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                {editId ? "Editar Evento" : "Novo Evento"}
              </h2>
              <button
                onClick={() => setShowForm(false)}
                className="p-2 rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
              {/* Banner */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Imagem do Banner (opcional)
                </label>
                <div className="relative h-40 rounded-2xl bg-slate-100 dark:bg-white/5 border-2 border-dashed border-slate-200 dark:border-white/15 overflow-hidden flex items-center justify-center">
                  {imagePreview || imageUrl ? (
                    <>
                      <img
                        src={imagePreview || imageUrl}
                        alt="Preview"
                        className="w-full h-full object-cover"
                        style={{ objectPosition: `center ${bannerPosY}%` }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setImageFile(null);
                          setImagePreview(null);
                          setImageUrl("");
                        }}
                        className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/60 text-white"
                      >
                        <X size={14} />
                      </button>
                    </>
                  ) : (
                    <label className="cursor-pointer flex flex-col items-center gap-1.5 text-slate-400">
                      <Camera size={24} />
                      <span className="text-xs font-medium">Escolher imagem</span>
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
                  )}
                </div>
                {(imagePreview || imageUrl) && (
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span>Posição vertical:</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={bannerPosY}
                      onChange={(e) => setBannerPosY(parseInt(e.target.value, 10))}
                      className="flex-1 accent-[#1B3B6B]"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Título
                </label>
                <input
                  required
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder="Ex: Encontro de Jovens"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Descrição
                </label>
                <textarea
                  rows={3}
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Detalhes do evento..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Data
                  </label>
                  <input
                    required
                    type="date"
                    value={data}
                    onChange={(e) => setData(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Horário
                  </label>
                  <input
                    required
                    type="time"
                    value={hora}
                    onChange={(e) => setHora(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Local / Endereço
                </label>
                <input
                  required
                  value={endereco}
                  onChange={(e) => setEndereco(e.target.value)}
                  placeholder="Ex: Igreja Sede"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Tipo de inscrição
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["gratuito", "pago", "cota"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTipo(t)}
                      className={`py-2.5 rounded-xl text-xs font-semibold capitalize border transition-colors ${
                        tipo === t
                          ? "bg-[#1B3B6B] border-[#1B3B6B] text-white"
                          : "bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {tipo === "pago" && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Valor (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={preco}
                      onChange={(e) => setPreco(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Chave Pix
                    </label>
                    <input
                      value={pixKey}
                      onChange={(e) => setPixKey(e.target.value)}
                      placeholder="CPF, e-mail ou chave"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              {tipo === "cota" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    O que cada pessoa deve levar?
                  </label>
                  <textarea
                    rows={2}
                    value={cotaDesc}
                    onChange={(e) => setCotaDesc(e.target.value)}
                    placeholder="Ex: Homens trazem refrigerante, mulheres trazem salgado..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white resize-none"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3.5 rounded-xl bg-[#1B3B6B] hover:bg-[#152f57] text-white font-semibold text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {saving ? <Loader2 size={18} className="animate-spin" /> : editId ? "Salvar Alterações" : "Publicar Evento"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
