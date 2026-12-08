import React, { useState, useEffect } from "react";
import { Mail, Lock, User, Phone, Users, Eye, EyeOff, Loader2, ArrowRight, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { supabase, type KefelCelula } from "@/lib/supabase";

type AuthMode = "login" | "register" | "forgot";

export function Login() {
  const { login, register, resetPassword } = useAuth();
  const [mode, setMode] = useState<AuthMode>("login");

  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [telefone, setTelefone] = useState("");
  const [celulaId, setCelulaId] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [celulas, setCelulas] = useState<KefelCelula[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from("kefel_celulas")
      .select("id, nome, dia_semana")
      .order("nome")
      .then(({ data }) => {
        if (data) setCelulas(data as KefelCelula[]);
      });
  }, []);

  const formatPhone = (val: string) => {
    const clean = val.replace(/\D/g, "").slice(0, 11);
    if (clean.length <= 2) return clean;
    if (clean.length <= 7) return `(${clean.slice(0, 2)}) ${clean.slice(2)}`;
    return `(${clean.slice(0, 2)}) ${clean.slice(2, 7)}-${clean.slice(7)}`;
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      if (mode === "login") {
        const res = await login(email, password);
        if (!res.success) setError(res.message || "Credenciais inválidas.");
      } else if (mode === "register") {
        const res = await register({
          nome,
          email,
          password,
          celulaId: celulaId || null,
          telefone,
        });
        if (!res.success) {
          setError(res.message || "Erro ao criar conta.");
        } else if (res.needsEmailConfirmation) {
          setSuccessMsg(res.message || "Verifique seu e-mail para confirmar a conta.");
          setMode("login");
        }
      } else {
        const res = await resetPassword(email);
        if (!res.success) setError(res.message || "Erro ao enviar e-mail.");
        else setSuccessMsg(res.message || "E-mail de recuperação enviado!");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center bg-slate-50 dark:bg-[#090D16] px-4 py-10">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-20 h-20 rounded-3xl bg-white dark:bg-[#111827] shadow-sm border border-slate-200/80 dark:border-white/10 flex items-center justify-center mb-4 p-3">
            <img src="/logo.png" alt="Kefel Discipulado" className="w-full h-full object-contain" />
          </div>
          <h1 className="font-heading text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Kefel Discipulado
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Bíblia, oração, eventos e comunhão em um só lugar
          </p>
        </div>

        {/* Auth Card */}
        <div className="bg-white dark:bg-[#111827] rounded-3xl border border-slate-200/80 dark:border-white/10 shadow-sm p-6 sm:p-8">
          {mode !== "forgot" && (
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-white/5 mb-6">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className={`py-2.5 text-sm font-semibold rounded-lg transition-all ${
                  mode === "login"
                    ? "bg-white dark:bg-[#1B3B6B] text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => switchMode("register")}
                className={`py-2.5 text-sm font-semibold rounded-lg transition-all ${
                  mode === "register"
                    ? "bg-white dark:bg-[#1B3B6B] text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                }`}
              >
                Criar Conta
              </button>
            </div>
          )}

          {mode === "forgot" && (
            <div className="mb-6">
              <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                Recuperar senha
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Informe o e-mail da sua conta para receber o link de redefinição.
              </p>
            </div>
          )}

          {successMsg && (
            <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 flex items-start gap-2.5 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-600 dark:text-rose-300 text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Nome completo
                </label>
                <div className="relative">
                  <User size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Ex: João Silva"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1B3B6B]/40 focus:border-[#1B3B6B] transition-all"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                E-mail
              </label>
              <div className="relative">
                <Mail size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seuemail@exemplo.com"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1B3B6B]/40 focus:border-[#1B3B6B] transition-all"
                />
              </div>
            </div>

            {mode !== "forgot" && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Senha
                  </label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => switchMode("forgot")}
                      className="text-xs font-medium text-[#1B3B6B] dark:text-blue-400 hover:underline"
                    >
                      Esqueci a senha
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full pl-10 pr-11 py-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1B3B6B]/40 focus:border-[#1B3B6B] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>
            )}

            {mode === "register" && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Sua Célula
                  </label>
                  <div className="relative">
                    <Users size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <select
                      value={celulaId}
                      onChange={(e) => setCelulaId(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1B3B6B]/40 focus:border-[#1B3B6B] transition-all"
                    >
                      <option value="">Ainda não participo de uma célula</option>
                      {celulas.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome} {c.dia_semana ? `(${c.dia_semana})` : ""}
                        </option>
                      ))}
                    </select>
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
                      value={telefone}
                      onChange={(e) => setTelefone(formatPhone(e.target.value))}
                      placeholder="(00) 00000-0000"
                      className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1B3B6B]/40 focus:border-[#1B3B6B] transition-all"
                    />
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3.5 rounded-xl bg-[#1B3B6B] hover:bg-[#152f57] text-white font-semibold text-sm shadow-sm active:scale-[0.99] transition-all disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loading ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <>
                  <span>
                    {mode === "login"
                      ? "Entrar"
                      : mode === "register"
                      ? "Criar minha conta"
                      : "Enviar link de recuperação"}
                  </span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>

            {mode === "forgot" && (
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="w-full py-2.5 text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              >
                Voltar para o login
              </button>
            )}
          </form>
        </div>

        <p className="text-center text-xs text-slate-400 dark:text-slate-500 mt-6">
          Comunidade Kefel · Acesso seguro via e-mail
        </p>
      </div>
    </div>
  );
}
