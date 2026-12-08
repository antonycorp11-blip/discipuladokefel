import { useState, useEffect, useCallback } from "react";
import {
  Search,
  Trash2,
  MessageCircle,
  Loader2,
  Award,
  CheckCircle2,
  XCircle,
  Bell,
} from "lucide-react";
import { supabase, type KefelProfile, type KefelRole } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

const BADGE_LABELS: Record<string, string> = {
  lider: "Líder de Célula",
  discipulador: "Discipulador",
};

export function UserManagement({ embedded = false }: { embedded?: boolean }) {
  const { user: currentUser, showToast, deleteProfile, updateUserRole } = useAuth();
  const [users, setUsers] = useState<KefelProfile[]>([]);
  const [celulas, setCelulas] = useState<Array<{ id: string; nome: string }>>([]);
  const [badgeRequests, setBadgeRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | KefelRole>("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [usersRes, celRes, reqRes] = await Promise.all([
      supabase.from("kefel_profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("kefel_celulas").select("id, nome").order("nome"),
      supabase
        .from("kefel_badge_requests")
        .select("*, kefel_profiles(nome, avatar_url)")
        .eq("status", "pendente")
        .order("created_at", { ascending: true }),
    ]);

    if (!usersRes.error) setUsers((usersRes.data || []) as KefelProfile[]);
    if (!celRes.error) setCelulas((celRes.data || []) as any[]);
    if (!reqRes.error) setBadgeRequests(reqRes.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (currentUser?.role === "master") loadData();
  }, [currentUser?.role, loadData]);

  const handleChangeCell = async (userId: string, cellId: string) => {
    const val = cellId === "none" ? null : cellId;
    const { error } = await supabase.from("kefel_profiles").update({ celula_id: val }).eq("id", userId);
    if (!error) {
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, celula_id: val } : u)));
      showToast("Célula atualizada!");
    } else {
      showToast("Erro ao atualizar célula.", "error");
    }
  };

  const handleChangeRole = async (userId: string, role: KefelRole) => {
    const { success } = await updateUserRole(userId, role);
    if (success) {
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role } : u)));
      showToast("Permissão atualizada!");
    } else {
      showToast("Erro ao atualizar permissão.", "error");
    }
  };

  const handleReviewBadge = async (req: any, approve: boolean) => {
    setBusyId(req.id);
    if (approve) {
      const { data: prof } = await supabase
        .from("kefel_profiles")
        .select("badges")
        .eq("id", req.user_id)
        .single();
      const badges = Array.isArray(prof?.badges) ? [...prof.badges] : [];
      if (!badges.includes(req.badge_key)) badges.push(req.badge_key);
      await supabase.from("kefel_profiles").update({ badges }).eq("id", req.user_id);
    }

    const { error } = await supabase
      .from("kefel_badge_requests")
      .update({
        status: approve ? "aprovado" : "rejeitado",
        reviewed_at: new Date().toISOString(),
        reviewed_by: currentUser?.id,
      })
      .eq("id", req.id);

    if (!error) {
      setBadgeRequests((prev) => prev.filter((r) => r.id !== req.id));
      showToast(approve ? "Selo aprovado!" : "Solicitação recusada.", approve ? "success" : "info");
    } else {
      showToast("Erro ao processar solicitação.", "error");
    }
    setBusyId(null);
  };

  const handleDelete = async (u: KefelProfile) => {
    if (!window.confirm(`Deseja realmente remover ${u.nome}?`)) return;
    setBusyId(u.id);
    const { success } = await deleteProfile(u.id);
    if (success) {
      setUsers((prev) => prev.filter((x) => x.id !== u.id));
      showToast("Usuário removido.");
    } else {
      showToast("Erro ao remover usuário.", "error");
    }
    setBusyId(null);
  };

  if (currentUser?.role !== "master") {
    return (
      <div className="p-10 text-center text-sm font-semibold text-slate-400">
        Acesso restrito ao Discipulador Master.
      </div>
    );
  }

  const filtered = users.filter((u) => {
    if (roleFilter !== "all" && u.role !== roleFilter) return false;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      (u.nome || "").toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q) ||
      (u.telefone || "").includes(q)
    );
  });

  return (
    <div className={embedded ? "space-y-5" : "max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-5"}>
      {/* Solicitações de Selo Pendentes */}
      {badgeRequests.length > 0 && (
        <section className="rounded-2xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25 p-4 space-y-3">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 text-xs font-bold">
            <Bell size={15} />
            <span>Solicitações de Selos Pendentes ({badgeRequests.length})</span>
          </div>
          <div className="space-y-2">
            {badgeRequests.map((req) => (
              <div
                key={req.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white dark:bg-[#111827] border border-amber-100 dark:border-white/10"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {req.kefel_profiles?.nome || "Membro"}
                  </p>
                  <p className="text-xs text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
                    <Award size={12} /> {BADGE_LABELS[req.badge_key] || req.badge_key}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    disabled={busyId === req.id}
                    onClick={() => handleReviewBadge(req, false)}
                    className="p-2 rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-500"
                    title="Recusar"
                  >
                    <XCircle size={17} />
                  </button>
                  <button
                    disabled={busyId === req.id}
                    onClick={() => handleReviewBadge(req, true)}
                    className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600"
                    title="Aprovar"
                  >
                    <CheckCircle2 size={17} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por nome, e-mail ou WhatsApp..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as any)}
          className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10 text-sm text-slate-700 dark:text-slate-200 sm:w-44"
        >
          <option value="all">Todos ({users.length})</option>
          <option value="membro">Membros</option>
          <option value="lider">Líderes</option>
          <option value="master">Masters</option>
        </select>
      </div>

      {/* Lista */}
      {loading ? (
        <div className="py-12 flex justify-center">
          <Loader2 className="animate-spin text-[#1B3B6B]" />
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((u) => {
            const cleanPhone = (u.telefone || "").replace(/\D/g, "");
            return (
              <div
                key={u.id}
                className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/10 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#1B3B6B] text-white flex items-center justify-center text-sm font-bold overflow-hidden shrink-0">
                    {u.avatar_url ? (
                      <img src={u.avatar_url} alt={u.nome} className="w-full h-full object-cover" />
                    ) : (
                      (u.nome || "M").charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{u.nome}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {u.email && !u.email.startsWith("anon_") ? u.email : "Conta antiga (sem e-mail)"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={u.celula_id || "none"}
                    onChange={(e) => handleChangeCell(u.id, e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-200 max-w-[150px]"
                  >
                    <option value="none">Sem célula</option>
                    {celulas.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </select>

                  <select
                    value={u.role}
                    disabled={u.id === currentUser.id}
                    onChange={(e) => handleChangeRole(u.id, e.target.value as KefelRole)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50"
                  >
                    <option value="membro">Membro</option>
                    <option value="lider">Líder</option>
                    <option value="master">Master</option>
                  </select>

                  {cleanPhone && (
                    <a
                      href={`https://wa.me/55${cleanPhone}`}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      title="Abrir WhatsApp"
                    >
                      <MessageCircle size={15} />
                    </a>
                  )}

                  {u.role !== "master" && u.id !== currentUser.id && (
                    <button
                      disabled={busyId === u.id}
                      onClick={() => handleDelete(u)}
                      className="p-2 rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-500 disabled:opacity-40"
                      title="Excluir usuário"
                    >
                      {busyId === u.id ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                    </button>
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
