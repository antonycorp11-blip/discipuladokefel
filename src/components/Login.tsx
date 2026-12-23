import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  ArrowRight,
  CheckCircle2,
  Smartphone,
  MessageCircle,
} from "lucide-react";
import { KNOWN_DEVICE_KEY, useAuth } from "@/context/AuthContext";
import { getInvitedCell, setInvitedCell } from "@/lib/invite";
import { InstallAppGuide } from "./InstallAppGuide";
import { SignupChat } from "./SignupChat";

type AuthMode = "login" | "register" | "forgot";

export function Login() {
  const { login, resetPassword } = useAuth();
  const [searchParams] = useSearchParams();
  const linkedCellId = searchParams.get("celula") || undefined;
  const [initialCellId] = useState(() => linkedCellId || getInvitedCell());

  useEffect(() => {
    if (linkedCellId) setInvitedCell(linkedCellId);
  }, [linkedCellId]);

  // Quem nunca entrou neste aparelho começa pelo cadastro
  const [mode, setMode] = useState<AuthMode>(() =>
    linkedCellId || searchParams.get("modo") === "cadastro" || !localStorage.getItem(KNOWN_DEVICE_KEY)
      ? "register"
      : "login"
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setSuccessMsg(null);
  };

  if (mode === "register") {
    return (
      <SignupChat
        initialCellId={initialCellId}
        onLogin={(knownEmail) => {
          if (knownEmail) setEmail(knownEmail);
          switchMode("login");
        }}
      />
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      if (mode === "login") {
        const res = await login(email, password);
        if (!res.success) setError(res.message || "Credenciais inválidas.");
      } else {
        const res = await resetPassword(email);
        if (!res.success) setError(res.message || "Erro ao enviar e-mail.");
        else setSuccessMsg(res.message || "Link de recuperação enviado!");
      }
    } finally {
      setLoading(false);
    }
  };

  const labelClass = "block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5";

  return (
    <div className="min-h-dvh bg-ambient flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="flex flex-col items-center text-center">
          <div className="w-20 h-20 rounded-[1.75rem] hero-celestial p-3 mb-4">
            <img src="/logo-mark.png" alt="" className="w-full h-full object-contain" />
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Kefel Discipulado
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Bíblia, oração, eventos e comunhão em um só lugar
          </p>
        </div>

        <form onSubmit={handleSubmit} className="card-premium rounded-[2rem] p-6 sm:p-8 space-y-4">
          <div>
            <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
              {mode === "login" ? "Entrar" : "Recuperar senha"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {mode === "login"
                ? "Você entra uma vez e o app não pede mais."
                : "Enviaremos um link de redefinição para o seu e-mail."}
            </p>
          </div>

          {successMsg && (
            <div role="status" className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-start gap-2.5 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}
          {error && (
            <div role="alert" className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-300 text-xs font-medium">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="login-email" className={labelClass}>
              E-mail
            </label>
            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                id="login-email"
                name="username"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seuemail@exemplo.com"
                className="w-full pl-10 pr-4 py-3 rounded-xl input-premium text-base text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {mode === "login" && (
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className={labelClass}>
                  Senha
                </label>
                <button
                  type="button"
                  onClick={() => switchMode("forgot")}
                  className="mb-1.5 text-xs font-semibold text-[#1B3B6B] dark:text-blue-400 hover:underline"
                >
                  Esqueci a senha
                </button>
              </div>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Sua senha"
                  className="w-full pl-10 pr-11 py-3 rounded-xl input-premium text-base text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Esconder senha" : "Mostrar senha"}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-400"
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
            {loading ? <Loader2 size={18} className="animate-spin" /> : mode === "login" ? "Entrar" : "Enviar link"}
          </button>

          {mode === "forgot" && (
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="w-full py-2 text-xs font-semibold text-slate-500 dark:text-slate-400"
            >
              Voltar para o login
            </button>
          )}
        </form>

        <div className="card-premium rounded-2xl divide-y divide-slate-200/70 dark:divide-white/10">
          {[
            {
              icon: MessageCircle,
              title: "Primeiro acesso? Faça seu cadastro",
              onClick: () => switchMode("register"),
            },
            {
              icon: Smartphone,
              title: "Como salvar o app no celular",
              onClick: () => setShowInstallGuide(true),
            },
          ].map((item) => (
            <button key={item.title} onClick={item.onClick} className="w-full px-4 py-4 flex items-center gap-3 text-left">
              <item.icon size={18} className="text-[#1B3B6B] dark:text-blue-300 shrink-0" />
              <span className="flex-1 text-sm font-bold text-slate-900 dark:text-white">{item.title}</span>
              <ArrowRight size={15} className="text-slate-400 shrink-0" />
            </button>
          ))}
        </div>
      </div>

      <InstallAppGuide open={showInstallGuide} onClose={() => setShowInstallGuide(false)} />
    </div>
  );
}
