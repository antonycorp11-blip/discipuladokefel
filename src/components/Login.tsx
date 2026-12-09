import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Mail,
  Lock,
  User,
  Phone,
  Users,
  Eye,
  EyeOff,
  Loader2,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useAuth } from "@/context/AuthContext";
import { supabase, type KefelCelula, type KefelMembroConvite } from "@/lib/supabase";
import { InstallAppGuide } from "./InstallAppGuide";

type AuthMode = "login" | "register" | "forgot";
type RegisterStep = "cell" | "pickName" | "credentials";

export function Login() {
  const { login, register, resetPassword, refreshProfile } = useAuth();
  const [searchParams] = useSearchParams();

  const initialCellParam = searchParams.get("celula") || "";
  const initialModeParam = searchParams.get("modo");

  const [mode, setMode] = useState<AuthMode>(
    initialModeParam === "cadastro" || initialCellParam ? "register" : "login"
  );
  const [regStep, setRegStep] = useState<RegisterStep>(
    initialCellParam ? "pickName" : "cell"
  );

  // Dados das células e nomes pré-cadastrados
  const [celulas, setCelulas] = useState<KefelCelula[]>([]);
  const [selectedCell, setSelectedCell] = useState<KefelCelula | null>(null);
  const [preMembers, setPreMembers] = useState<KefelMembroConvite[]>([]);
  const [loadingPreMembers, setLoadingPreMembers] = useState(false);
  const [selectedPreMember, setSelectedPreMember] = useState<KefelMembroConvite | null>(null);

  // Campos de formulário
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [telefone, setTelefone] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  useEffect(() => {
    supabase
      .from("kefel_celulas")
      .select("*, lider:lider_id(nome)")
      .order("nome")
      .then(({ data }) => {
        const list = (data || []) as KefelCelula[];
        setCelulas(list);
        if (initialCellParam) {
          const match = list.find((c) => c.id === initialCellParam);
          if (match) {
            setSelectedCell(match);
            setRegStep("pickName");
          }
        }
      });
  }, [initialCellParam]);

  useEffect(() => {
    if (!selectedCell) {
      setPreMembers([]);
      return;
    }
    setLoadingPreMembers(true);
    supabase
      .from("kefel_membros_convites")
      .select("*")
      .eq("celula_id", selectedCell.id)
      .is("claimed_by", null)
      .order("nome", { ascending: true })
      .then(({ data }) => {
        setPreMembers((data || []) as KefelMembroConvite[]);
        setLoadingPreMembers(false);
      });
  }, [selectedCell]);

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
    if (next === "register") {
      setRegStep(selectedCell ? "pickName" : "cell");
    }
  };

  const handleSelectCell = (cell: KefelCelula) => {
    setSelectedCell(cell);
    setSelectedPreMember(null);
    setNome("");
    setRegStep("pickName");
  };

  const handlePickPreMember = (m: KefelMembroConvite) => {
    setSelectedPreMember(m);
    setNome(m.nome);
    setRegStep("credentials");
  };

  const handleCustomNewMember = () => {
    setSelectedPreMember(null);
    setNome("");
    setRegStep("credentials");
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
      } else if (mode === "forgot") {
        const res = await resetPassword(email);
        if (!res.success) setError(res.message || "Erro ao enviar e-mail.");
        else setSuccessMsg(res.message || "Link de recuperação enviado!");
      } else {
        const finalName = selectedPreMember ? selectedPreMember.nome : nome.trim();
        const telClean = telefone.replace(/\D/g, "");

        const res = await register({
          nome: finalName,
          email,
          password,
          celulaId: selectedCell?.id || null,
          telefone: telClean,
        });

        if (!res.success) {
          setError(res.message || "Erro ao criar conta.");
        } else if (res.needsEmailConfirmation) {
          setSuccessMsg(
            res.message || "Conta criada! Confirme seu e-mail e depois entre com sua senha."
          );
          setMode("login");
        } else {
          // Vincula o pré-cadastro (data de nascimento + batismo) via RPC segura
          if (selectedPreMember) {
            await supabase.rpc("claim_member_invite", {
              p_invite_id: selectedPreMember.id,
              p_telefone: telClean || null,
            });
            await refreshProfile();
          }
          // Dispara automaticamente o tutorial animado de salvar na tela inicial
          sessionStorage.setItem("kefel_show_install_guide", "1");
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-ambient flex items-center justify-center px-4 py-10 relative overflow-hidden">
      <div className="w-full max-w-md space-y-6 relative z-10">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <div className="w-20 h-20 rounded-[1.75rem] hero-celestial p-3.5 flex items-center justify-center mb-4">
            <img
              src="/logo.png"
              alt="Kefel Discipulado"
              className="w-full h-full object-contain brightness-0 invert"
            />
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Kefel Discipulado
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Bíblia, oração, eventos e comunhão em um só lugar
          </p>
        </div>

        {/* Auth Card Premium */}
        <div className="card-premium rounded-[2rem] p-6 sm:p-8">
          {mode !== "forgot" && (
            <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-200/70 dark:bg-white/5 mb-6">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className={`py-2.5 text-sm font-bold rounded-xl transition-all ${
                  mode === "login"
                    ? "bg-white dark:bg-[#1B3B6B] text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => switchMode("register")}
                className={`py-2.5 text-sm font-bold rounded-xl transition-all ${
                  mode === "register"
                    ? "bg-white dark:bg-[#1B3B6B] text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                Primeiro Acesso
              </button>
            </div>
          )}

          {successMsg && (
            <div className="mb-5 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-start gap-2.5 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {error && (
            <div className="mb-5 p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-300 text-xs font-medium">
              {error}
            </div>
          )}

          <AnimatePresence mode="wait">
            {/* LOGIN OU RECUPERAR SENHA */}
            {(mode === "login" || mode === "forgot") && (
              <motion.form
                key={mode}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                onSubmit={handleSubmit}
                className="space-y-4"
              >
                {mode === "forgot" && (
                  <div className="mb-2">
                    <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                      Recuperar senha
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Enviaremos um link de redefinição para o seu e-mail.
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    E-mail
                  </label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="seuemail@exemplo.com"
                      className="w-full pl-10 pr-4 py-3 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                {mode === "login" && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Senha
                      </label>
                      <button
                        type="button"
                        onClick={() => switchMode("forgot")}
                        className="text-xs font-semibold text-[#1B3B6B] dark:text-blue-400 hover:underline"
                      >
                        Esqueci a senha
                      </button>
                    </div>
                    <div className="relative">
                      <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Sua senha"
                        className="w-full pl-10 pr-11 py-3 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-2xl btn-premium font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <>
                      <span>{mode === "login" ? "Entrar" : "Enviar link"}</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>

                {mode === "forgot" && (
                  <button
                    type="button"
                    onClick={() => switchMode("login")}
                    className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
                  >
                    Voltar para o login
                  </button>
                )}
              </motion.form>
            )}

            {/* CADASTRO PASSO 1: ESCOLHER CÉLULA */}
            {mode === "register" && regStep === "cell" && (
              <motion.div
                key="reg-cell"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                className="space-y-4"
              >
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Passo 1 de 3
                  </p>
                  <h2 className="font-heading text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                    Escolha sua Célula
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Toque na sua célula para localizar seu nome.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2.5 max-h-64 overflow-y-auto pr-1">
                  {celulas.map((cell) => (
                    <button
                      type="button"
                      key={cell.id}
                      onClick={() => handleSelectCell(cell)}
                      className="w-full text-left p-3.5 rounded-2xl bg-slate-50/90 dark:bg-white/5 hover:bg-blue-50 dark:hover:bg-blue-500/15 border border-slate-200/80 dark:border-white/10 hover:border-blue-400/50 transition-all flex items-center gap-3.5"
                    >
                      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#1B3B6B]/15 to-blue-500/10 flex items-center justify-center overflow-hidden shrink-0">
                        {cell.imagem_url ? (
                          <img src={cell.imagem_url} alt={cell.nome} className="w-full h-full object-cover" />
                        ) : (
                          <Users size={18} className="text-[#1B3B6B] dark:text-blue-400" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {cell.nome}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {cell.dia_semana}
                          {cell.lider?.nome ? ` · Líder ${cell.lider.nome.split(" ")[0]}` : ""}
                        </p>
                      </div>
                      <ArrowRight size={15} className="text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedCell(null);
                    setSelectedPreMember(null);
                    setRegStep("credentials");
                  }}
                  className="w-full py-2.5 text-xs font-semibold text-slate-500 hover:text-[#1B3B6B] dark:text-slate-400 dark:hover:text-blue-300 transition-colors"
                >
                  Ainda não participo de uma célula
                </button>
              </motion.div>
            )}

            {/* CADASTRO PASSO 2: ENCONTRAR O NOME NA CÉLULA */}
            {mode === "register" && regStep === "pickName" && selectedCell && (
              <motion.div
                key="reg-name"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                className="space-y-4"
              >
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setRegStep("cell")}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
                  >
                    <ChevronLeft size={15} /> Trocar célula
                  </button>
                  <span className="text-[11px] font-bold text-[#1B3B6B] dark:text-blue-400">
                    {selectedCell.nome}
                  </span>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Passo 2 de 3
                  </p>
                  <h2 className="font-heading text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                    Toque no seu nome
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Seu líder já preparou seu cadastro nesta célula.
                  </p>
                </div>

                {loadingPreMembers ? (
                  <div className="py-10 flex justify-center">
                    <Loader2 className="animate-spin text-[#1B3B6B]" />
                  </div>
                ) : preMembers.length === 0 ? (
                  <div className="p-5 rounded-2xl bg-slate-50 dark:bg-white/5 text-center space-y-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Nenhum nome aguardando cadastro nesta célula no momento.
                    </p>
                    <button
                      type="button"
                      onClick={handleCustomNewMember}
                      className="px-4 py-2 rounded-xl btn-premium text-xs font-bold"
                    >
                      Cadastrar meu nome manualmente
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {preMembers.map((m) => (
                      <button
                        type="button"
                        key={m.id}
                        onClick={() => handlePickPreMember(m)}
                        className="w-full text-left px-4 py-3.5 rounded-2xl bg-slate-50/90 dark:bg-white/5 hover:bg-blue-50 dark:hover:bg-blue-500/15 border border-slate-200/80 dark:border-white/10 hover:border-blue-400/50 transition-all flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-full bg-[#1B3B6B]/10 dark:bg-blue-500/20 text-[#1B3B6B] dark:text-blue-300 flex items-center justify-center text-xs font-bold shrink-0">
                            {m.nome.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {m.nome}
                          </span>
                        </div>
                        <ArrowRight size={15} className="text-slate-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}

                {preMembers.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCustomNewMember}
                    className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-[#1B3B6B] dark:text-slate-400"
                  >
                    Meu nome não está na lista
                  </button>
                )}
              </motion.div>
            )}

            {/* CADASTRO PASSO 3: COMPLETAR COM TELEFONE, E-MAIL E SENHA */}
            {mode === "register" && regStep === "credentials" && (
              <motion.form
                key="reg-creds"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                onSubmit={handleSubmit}
                className="space-y-4"
              >
                <button
                  type="button"
                  onClick={() => setRegStep(selectedCell ? "pickName" : "cell")}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
                >
                  <ChevronLeft size={15} /> Voltar
                </button>

                {selectedPreMember ? (
                  <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center gap-3">
                    <Sparkles size={18} className="text-[#1B3B6B] dark:text-blue-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        Olá, {selectedPreMember.nome}!
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {selectedCell?.nome} · Complete com WhatsApp, e-mail e senha.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                      Nome completo
                    </label>
                    <div className="relative">
                      <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={nome}
                        onChange={(e) => setNome(e.target.value)}
                        placeholder="Seu nome completo"
                        className="w-full pl-10 pr-4 py-3 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Telefone (WhatsApp)
                  </label>
                  <div className="relative">
                    <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="tel"
                      required
                      value={telefone}
                      onChange={(e) => setTelefone(formatPhone(e.target.value))}
                      placeholder="(00) 00000-0000"
                      className="w-full pl-10 pr-4 py-3 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    E-mail
                  </label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="seuemail@exemplo.com"
                      className="w-full pl-10 pr-4 py-3 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Crie uma senha
                  </label>
                  <div className="relative">
                    <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full pl-10 pr-11 py-3 rounded-xl input-premium text-sm text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-2xl btn-premium font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <>
                      <span>Concluir meu cadastro</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        {/* Botão Guia Animado de Instalação PWA */}
        <button
          onClick={() => setShowInstallGuide(true)}
          className="w-full card-premium rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:scale-[1.01] transition-transform"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Smartphone size={18} />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Como salvar o app na tela inicial
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Veja o passo a passo animado para iPhone e Android
              </p>
            </div>
          </div>
          <ArrowRight size={15} className="text-slate-400 shrink-0" />
        </button>
      </div>

      <InstallAppGuide open={showInstallGuide} onClose={() => setShowInstallGuide(false)} />
    </div>
  );
}
