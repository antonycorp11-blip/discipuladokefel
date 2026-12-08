import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import {
  Settings,
  LogOut,
  Users,
  Clock,
  Loader2,
  Camera,
  X,
  Trash2,
  Moon,
  Sun,
  Award,
  BookOpen,
  Send,
  Bookmark,
  Copy,
  Bell,
  LayoutDashboard,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useAuth } from "@/context/AuthContext";
import { useDarkMode } from "@/context/DarkModeContext";
import {
  supabase,
  type KefelCelula,
  type KefelProfile,
  type KefelFavorito,
} from "@/lib/supabase";
import { TOTAL_BIBLE_CHAPTERS } from "@/data/bible";

const BADGE_MAP: Record<
  string,
  { label: string; img: string; desc: string; ring: string }
> = {
  culto: {
    label: "Culto",
    img: "/badge_culto.png",
    desc: "Presença resgatada no culto dominical",
    ring: "ring-amber-400/50",
  },
  celula: {
    label: "Célula",
    img: "/badge_celula.png",
    desc: "Presença registrada na célula",
    ring: "ring-emerald-400/50",
  },
  biblia: {
    label: "Bíblia",
    img: "/badge_biblia.png",
    desc: "Leitura bíblica ativa no app",
    ring: "ring-blue-400/50",
  },
  cursao: {
    label: "Cursão",
    img: "/badge_cursao.png",
    desc: "Concluiu o Cursão de Teologia",
    ring: "ring-amber-500/50",
  },
  ctl: {
    label: "CTL",
    img: "/badge_ctl.png",
    desc: "Completou o treinamento CTL",
    ring: "ring-purple-400/50",
  },
  equipe: {
    label: "Equipe",
    img: "/badge_equipe.png",
    desc: "Membro da equipe de serviço",
    ring: "ring-slate-400/50",
  },
  lider: {
    label: "Líder",
    img: "/badge_lider.png",
    desc: "Líder de Célula",
    ring: "ring-amber-500/50",
  },
  discipulador: {
    label: "Discipulador",
    img: "/badge_discipulador.png",
    desc: "Discipulador da comunidade",
    ring: "ring-sky-400/50",
  },
};

function formatReadingTime(seconds: number) {
  if (!seconds) return "0 min";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m} min`;
}

export function Profile() {
  const { id } = useParams();
  const { user: currentUser, setUser, logout, showToast } = useAuth();
  const { isDark, toggleDark } = useDarkMode();

  const [profile, setProfile] = useState<KefelProfile | null>(null);
  const [meuGrupo, setMeuGrupo] = useState<KefelCelula | null>(null);
  const [celulas, setCelulas] = useState<KefelCelula[]>([]);
  const [favorites, setFavorites] = useState<KefelFavorito[]>([]);
  const [badgeRequests, setBadgeRequests] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [requesting, setRequesting] = useState<string | null>(null);
  const [activeBadge, setActiveBadge] = useState<string | null>(null);

  // Settings Modal
  const [showSettings, setShowSettings] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newCellId, setNewCellId] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  const isOwnProfile = !id || id === currentUser?.id;

  useEffect(() => {
    async function load() {
      const targetId = id || currentUser?.id;
      if (!targetId) return;
      setLoading(true);

      const [profRes, favRes, reqRes, cellsRes] = await Promise.all([
        supabase.from("kefel_profiles").select("*").eq("id", targetId).maybeSingle(),
        supabase
          .from("kefel_favoritos")
          .select("*")
          .eq("user_id", targetId)
          .order("created_at", { ascending: false }),
        isOwnProfile
          ? supabase
              .from("kefel_badge_requests")
              .select("badge_key, status")
              .eq("user_id", targetId)
          : Promise.resolve({ data: [] }),
        supabase.from("kefel_celulas").select("*").order("nome"),
      ]);

      const allCells = (cellsRes.data || []) as KefelCelula[];
      setCelulas(allCells);

      if (profRes.data) {
        const p = profRes.data as KefelProfile;
        setProfile(p);
        setNewName(p.nome || "");
        setNewPhone(p.telefone || "");
        setNewCellId(p.celula_id || "");
        setMeuGrupo(allCells.find((c) => c.id === p.celula_id) || null);
      }

      setFavorites((favRes.data || []) as KefelFavorito[]);

      const reqMap: Record<string, string> = {};
      ((reqRes.data as any[]) || []).forEach((r) => {
        reqMap[r.badge_key] = r.status;
      });
      setBadgeRequests(reqMap);
      setLoading(false);
    }

    load();
  }, [id, currentUser?.id, isOwnProfile]);

  const formatPhone = (val: string) => {
    const clean = val.replace(/\D/g, "").slice(0, 11);
    if (clean.length <= 2) return clean;
    if (clean.length <= 7) return `(${clean.slice(0, 2)}) ${clean.slice(2)}`;
    return `(${clean.slice(0, 2)}) ${clean.slice(2, 7)}-${clean.slice(7)}`;
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser) return;
    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const fileName = `${currentUser.id}_${Date.now()}.${ext}`;
      const { data: upData, error: upErr } = await supabase.storage
        .from("avatars")
        .upload(fileName, file, { upsert: true });
      if (upErr) throw upErr;
      const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(upData.path);
      const { data: updated, error: updErr } = await supabase
        .from("kefel_profiles")
        .update({ avatar_url: urlData.publicUrl })
        .eq("id", currentUser.id)
        .select("*")
        .single();
      if (updErr) throw updErr;
      setUser(updated as KefelProfile);
      setProfile(updated as KefelProfile);
      showToast("Foto atualizada!");
    } catch {
      showToast("Falha ao enviar foto.", "error");
    } finally {
      setUploading(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !newName.trim() || savingSettings) return;
    setSavingSettings(true);
    const telClean = newPhone.replace(/\D/g, "") || null;

    const { data, error } = await supabase
      .from("kefel_profiles")
      .update({
        nome: newName.trim(),
        telefone: telClean,
        celula_id: newCellId || null,
      })
      .eq("id", profile.id)
      .select("*")
      .single();

    if (!error && data) {
      const updated = data as KefelProfile;
      setProfile(updated);
      setMeuGrupo(celulas.find((c) => c.id === updated.celula_id) || null);
      if (isOwnProfile) setUser(updated);
      setShowSettings(false);
      showToast("Perfil atualizado!");
    } else {
      showToast("Erro ao salvar perfil.", "error");
    }
    setSavingSettings(false);
  };

  const handleRequestBadge = async (badgeKey: "lider" | "discipulador") => {
    if (!currentUser || requesting) return;
    setRequesting(badgeKey);
    const { error } = await supabase.from("kefel_badge_requests").insert({
      user_id: currentUser.id,
      badge_key: badgeKey,
      status: "pendente",
    });
    if (!error) {
      setBadgeRequests((prev) => ({ ...prev, [badgeKey]: "pendente" }));
      showToast("Solicitação enviada para aprovação!");
    } else {
      showToast("Você já possui uma solicitação pendente.", "info");
    }
    setRequesting(null);
  };

  const handleRemoveFavorite = async (favId: string) => {
    const { error } = await supabase.from("kefel_favoritos").delete().eq("id", favId);
    if (!error) {
      setFavorites((prev) => prev.filter((f) => f.id !== favId));
      showToast("Versículo removido dos favoritos.", "info");
    }
  };

  const getEffectiveBadges = (p: KefelProfile): string[] => {
    const set = new Set<string>(p.badges || []);
    if (p.role === "lider") set.add("lider");
    if (p.role === "master") set.add("discipulador");
    if ((p.cultos_presenca || 0) > 0) set.add("culto");
    if ((p.celulas_presenca || 0) > 0) set.add("celula");
    if ((p.bible_progress?.length || 0) > 0 || (p.tempo_leitura_total || 0) > 0) set.add("biblia");
    return Array.from(set);
  };

  if (loading) {
    return (
      <div className="py-24 flex justify-center">
        <Loader2 className="animate-spin text-[#1B3B6B] dark:text-blue-400" size={28} />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center text-slate-500">
        Perfil não encontrado.
      </div>
    );
  }

  const earnedBadges = getEffectiveBadges(profile);
  const completedChaps = profile.bible_progress?.length || 0;
  const isLeaderOrMaster = currentUser?.role === "lider" || currentUser?.role === "master";

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-6">
      {/* Hero Card */}
      <div className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative shrink-0">
              <div className="w-20 h-20 rounded-full bg-[#1B3B6B] text-white flex items-center justify-center text-2xl font-bold overflow-hidden ring-4 ring-slate-100 dark:ring-white/10">
                {uploading ? (
                  <Loader2 className="animate-spin" />
                ) : profile.avatar_url ? (
                  <img src={profile.avatar_url} alt={profile.nome} className="w-full h-full object-cover" />
                ) : (
                  profile.nome.charAt(0).toUpperCase()
                )}
              </div>
              {isOwnProfile && (
                <label className="absolute -bottom-1 -right-1 p-2 rounded-full bg-[#1B3B6B] text-white border-2 border-white dark:border-[#111827] cursor-pointer hover:bg-[#152f57] transition-colors">
                  <Camera size={13} />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploading}
                    onChange={handleAvatarUpload}
                  />
                </label>
              )}
            </div>

            <div className="min-w-0">
              <h1 className="font-heading text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white truncate">
                {profile.nome}
              </h1>
              <div className="flex items-center gap-2 flex-wrap mt-1">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/15 text-[#1B3B6B] dark:text-blue-300 capitalize">
                  {profile.role === "master" ? "Discipulador" : profile.role}
                </span>
                {meuGrupo && (
                  <span className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                    <Users size={12} /> {meuGrupo.nome}
                  </span>
                )}
              </div>
              {isOwnProfile && profile.email && (
                <p className="text-xs text-slate-400 mt-1 truncate">{profile.email}</p>
              )}
            </div>
          </div>

          {isOwnProfile && (
            <button
              onClick={() => setShowSettings(true)}
              className="p-2.5 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors shrink-0"
              aria-label="Configurações"
            >
              <Settings size={18} />
            </button>
          )}
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-3 gap-3 mt-6 pt-5 border-t border-slate-100 dark:border-white/5">
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 text-center">
            <Clock size={16} className="mx-auto text-[#1B3B6B] dark:text-blue-400 mb-1" />
            <p className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
              {formatReadingTime(profile.tempo_leitura_total || 0)}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Leitura</p>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 text-center">
            <BookOpen size={16} className="mx-auto text-emerald-500 mb-1" />
            <p className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
              {completedChaps}/{TOTAL_BIBLE_CHAPTERS}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Capítulos</p>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/5 text-center">
            <Award size={16} className="mx-auto text-amber-500 mb-1" />
            <p className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
              {profile.cultos_presenca || 0}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Cultos</p>
          </div>
        </div>
      </div>

      {/* Atalho Painel de Gestão (apenas para Líder / Master no próprio perfil) */}
      {isOwnProfile && isLeaderOrMaster && (
        <Link
          to="/gestao"
          className="rounded-2xl bg-[#1B3B6B] text-white p-4 sm:p-5 flex items-center justify-between shadow-sm hover:bg-[#152f57] transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <LayoutDashboard size={20} />
            </div>
            <div>
              <p className="font-heading font-bold text-sm">Painel de Gestão & Relatórios</p>
              <p className="text-xs text-blue-200">
                Enviar relatórios, acompanhar células, indicadores e usuários
              </p>
            </div>
          </div>
        </Link>
      )}

      {/* Selos e Conquistas */}
      <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Award size={18} className="text-amber-500" />
            Selos ({earnedBadges.length}/{Object.keys(BADGE_MAP).length})
          </h2>
        </div>

        <div className="grid grid-cols-4 gap-3">
          {Object.entries(BADGE_MAP).map(([key, badge]) => {
            const has = earnedBadges.includes(key);
            const count =
              key === "culto"
                ? profile.cultos_presenca || 0
                : key === "celula"
                ? profile.celulas_presenca || 0
                : key === "biblia"
                ? completedChaps
                : 0;

            return (
              <button
                key={key}
                onClick={() => setActiveBadge(activeBadge === key ? null : key)}
                className={`flex flex-col items-center p-2.5 rounded-2xl transition-all ${
                  activeBadge === key
                    ? "bg-slate-100 dark:bg-white/10"
                    : "hover:bg-slate-50 dark:hover:bg-white/5"
                }`}
              >
                <div className="relative">
                  <div
                    className={`w-14 h-14 rounded-full p-1.5 ring-2 flex items-center justify-center bg-slate-900 ${
                      has ? badge.ring : "ring-slate-200 dark:ring-white/10 opacity-30 grayscale"
                    }`}
                  >
                    <img src={badge.img} alt={badge.label} className="w-full h-full object-contain" />
                  </div>
                  {has && count > 1 && (
                    <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-amber-400 text-amber-950 text-[10px] font-extrabold flex items-center justify-center shadow">
                      {count}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 mt-1.5">
                  {badge.label}
                </span>
              </button>
            );
          })}
        </div>

        {activeBadge && BADGE_MAP[activeBadge] && (
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 flex items-center justify-between gap-3 text-xs">
            <div>
              <p className="font-bold text-slate-900 dark:text-white">
                {BADGE_MAP[activeBadge].label}
                {!earnedBadges.includes(activeBadge) && " · Bloqueado"}
              </p>
              <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                {BADGE_MAP[activeBadge].desc}
              </p>
            </div>
            {isOwnProfile &&
              (activeBadge === "lider" || activeBadge === "discipulador") &&
              !earnedBadges.includes(activeBadge) && (
                <button
                  disabled={
                    requesting === activeBadge || badgeRequests[activeBadge] === "pendente"
                  }
                  onClick={() => handleRequestBadge(activeBadge as "lider" | "discipulador")}
                  className="px-3 py-1.5 rounded-lg bg-[#1B3B6B] text-white font-semibold shrink-0 disabled:opacity-50 inline-flex items-center gap-1"
                >
                  {badgeRequests[activeBadge] === "pendente" ? (
                    "Aguardando"
                  ) : (
                    <>
                      <Send size={12} /> Solicitar
                    </>
                  )}
                </button>
              )}
          </div>
        )}
      </section>

      {/* Versículos Salvos */}
      <section className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Bookmark size={18} className="text-[#1B3B6B] dark:text-blue-400" />
            Versículos Salvos ({favorites.length})
          </h2>
        </div>

        {favorites.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-6">
            Nenhum versículo salvo ainda. Toque em um versículo na Bíblia para salvar.
          </p>
        ) : (
          <div className="space-y-3">
            {favorites.map((fav) => (
              <div
                key={fav.id}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-white/5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1B3B6B] dark:text-blue-400">
                    {fav.livro} {fav.capitulo}:{fav.versiculo}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {fav.created_at && (
                      <span className="text-[11px] text-slate-400">
                        {formatDistanceToNow(new Date(fav.created_at), {
                          addSuffix: true,
                          locale: ptBR,
                        })}
                      </span>
                    )}
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(
                          `"${fav.texto}" — ${fav.livro} ${fav.capitulo}:${fav.versiculo}`
                        );
                        showToast("Versículo copiado!", "info");
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
                      title="Copiar"
                    >
                      <Copy size={14} />
                    </button>
                    {isOwnProfile && (
                      <button
                        onClick={() => handleRemoveFavorite(fav.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                        title="Remover"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
                <p className="font-bible text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  “{fav.texto}”
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Ações da Conta */}
      {isOwnProfile && (
        <div className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 overflow-hidden shadow-sm">
          <button
            onClick={toggleDark}
            className="w-full px-6 py-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-white/5 border-b border-slate-100 dark:border-white/5 transition-colors"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-200">
              {isDark ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} className="text-slate-500" />}
              Aparência ({isDark ? "Modo Escuro" : "Modo Claro"})
            </span>
            <span className="text-xs font-semibold text-[#1B3B6B] dark:text-blue-400">Alternar</span>
          </button>

          <button
            onClick={logout}
            className="w-full px-6 py-4 flex items-center gap-3 text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
          >
            <LogOut size={18} />
            <span>Sair da Conta</span>
          </button>
        </div>
      )}

      {/* Modal de Configurações */}
      {showSettings && (
        <div
          className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowSettings(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#111827] w-full max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-white/10 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                Editar Perfil
              </h2>
              <button
                onClick={() => setShowSettings(false)}
                className="p-2 rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nome completo
                </label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  WhatsApp
                </label>
                <input
                  type="tel"
                  value={formatPhone(newPhone)}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="(00) 00000-0000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Sua Célula
                </label>
                <select
                  value={newCellId}
                  onChange={(e) => setNewCellId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
                >
                  <option value="">Sem célula vinculada</option>
                  {celulas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-white/5">
                <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <Bell size={16} className="text-[#1B3B6B] dark:text-blue-400" />
                  <span>Notificações Push</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const os = (window as any).OneSignal;
                      if (os?.Notifications) {
                        await os.Notifications.requestPermission();
                        showToast("Preferência de notificação atualizada!");
                      } else {
                        showToast("Notificações indisponíveis neste navegador.", "info");
                      }
                    } catch {
                      showToast("Não foi possível ativar notificações.", "error");
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#1B3B6B] text-white text-xs font-semibold"
                >
                  Ativar
                </button>
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="w-full py-3.5 rounded-xl bg-[#1B3B6B] hover:bg-[#152f57] text-white font-semibold text-sm flex items-center justify-center gap-2"
              >
                {savingSettings ? <Loader2 size={18} className="animate-spin" /> : "Salvar Alterações"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
