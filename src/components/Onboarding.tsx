import React, { useState, useEffect } from "react";
import { Users, CheckCircle2, Loader2, User, Phone, LogOut } from "lucide-react";
import { supabase, type KefelCelula, type KefelProfile } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

export function Onboarding({ onSkip }: { onSkip?: () => void }) {
  const { user, showToast, setUser, logout } = useAuth();
  const [celulas, setCelulas] = useState<KefelCelula[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [selectedCell, setSelectedCell] = useState<string>("");
  const [nome, setNome] = useState(user?.nome || "");
  const [telefone, setTelefone] = useState(user?.telefone || "");

  useEffect(() => {
    supabase
      .from("kefel_celulas")
      .select("*")
      .order("nome", { ascending: true })
      .then(({ data }) => {
        setCelulas((data || []) as KefelCelula[]);
        setLoading(false);
      });
  }, []);

  const formatPhone = (val: string) => {
    const clean = val.replace(/\D/g, "").slice(0, 11);
    if (clean.length <= 2) return clean;
    if (clean.length <= 7) return `(${clean.slice(0, 2)}) ${clean.slice(2)}`;
    return `(${clean.slice(0, 2)}) ${clean.slice(2, 7)}-${clean.slice(7)}`;
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !nome.trim() || saving) return;
    setSaving(true);

    const telClean = telefone.replace(/\D/g, "") || null;
    const { data: updated, error } = await supabase
      .from("kefel_profiles")
      .update({
        nome: nome.trim(),
        celula_id: selectedCell || null,
        telefone: telClean,
      })
      .eq("id", user.id)
      .select("*")
      .single();

    if (!error && updated) {
      setUser(updated as KefelProfile);
      showToast("Perfil configurado! Bem-vindo ao Kefel.");
      if (onSkip) onSkip();
    } else {
      showToast("Erro ao salvar perfil: " + (error?.message || "tente novamente"), "error");
    }
    setSaving(false);
  };

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-[#090D16] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg bg-white dark:bg-[#111827] rounded-3xl border border-slate-200/80 dark:border-white/10 shadow-sm p-6 sm:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <img src="/logo.png" alt="Kefel" className="w-14 h-14 object-contain mb-3" />
          <h1 className="font-heading text-2xl font-extrabold text-slate-900 dark:text-white">
            Complete seu cadastro
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Escolha sua célula para participar do discipulado e do ranking.
          </p>
        </div>

        <form onSubmit={handleFinish} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Seu nome completo
            </label>
            <div className="relative">
              <User size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: João da Silva"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1B3B6B]/40"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              WhatsApp <span className="text-slate-400 font-normal">(opcional)</span>
            </label>
            <div className="relative">
              <Phone size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="tel"
                value={formatPhone(telefone)}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="(00) 00000-0000"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1B3B6B]/40"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
              Escolha sua célula
            </label>
            {loading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="animate-spin text-[#1B3B6B]" />
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
                {celulas.map((c) => {
                  const selected = selectedCell === c.id;
                  return (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() => setSelectedCell(c.id)}
                      className={`p-3.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                        selected
                          ? "bg-[#1B3B6B] border-[#1B3B6B] text-white shadow-sm"
                          : "bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:border-[#1B3B6B]/40"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Users size={16} className="shrink-0 opacity-80" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{c.nome}</p>
                          {c.dia_semana && (
                            <p className={`text-[11px] truncate ${selected ? "text-blue-100" : "text-slate-400"}`}>
                              {c.dia_semana}
                            </p>
                          )}
                        </div>
                      </div>
                      {selected && <CheckCircle2 size={16} className="shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={!selectedCell || !nome.trim() || saving}
            className="w-full py-3.5 rounded-xl bg-[#1B3B6B] hover:bg-[#152f57] text-white font-semibold text-sm transition-all disabled:opacity-40 flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 size={18} className="animate-spin" /> : "Concluir e Entrar"}
          </button>

          <div className="flex items-center justify-between pt-2">
            {onSkip && (
              <button
                type="button"
                onClick={onSkip}
                className="text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400"
              >
                Escolher depois
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-rose-500 hover:text-rose-600"
            >
              <LogOut size={14} /> Sair da conta
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
