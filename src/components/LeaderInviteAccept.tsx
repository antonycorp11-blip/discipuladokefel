import React, { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ShieldCheck,
  Mail,
  Lock,
  Phone,
  Eye,
  EyeOff,
  Loader2,
  ArrowRight,
  Users,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { supabase, type KefelLiderConvite } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

export function LeaderInviteAccept() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { user, refreshProfile, showToast } = useAuth();

  const [invite, setInvite] = useState<KefelLiderConvite | null>(null);
  const [loadingInvite, setLoadingInvite] = useState(true);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [telefone, setTelefone] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setInviteError("Link de convite inválido.");
      setLoadingInvite(false);
      return;
    }

    supabase
      .from("kefel_lider_convites")
      .select("*, kefel_celulas(id, nome, dia_semana, imagem_url)")
      .eq("token", token)
      .maybeSingle()
      .then(({ data, error: err }) => {
        if (err || !data) {
          setInviteError("Este convite não foi encontrado ou foi removido.");
        } else if ((data as any).usado) {
          setInviteError("Este link de convite já foi utilizado.");
        } else {
          setInvite(data as KefelLiderConvite);
        }
        setLoadingInvite(false);
      });
  }, [token]);

  const formatPhone = (val: string) => {
    const clean = val.replace(/\D/g, "").slice(0, 11);
    if (clean.length <= 2) return clean;
    if (clean.length <= 7) return `(${clean.slice(0, 2)}) ${clean.slice(2)}`;
    return `(${clean.slice(0, 2)}) ${clean.slice(2, 7)}-${clean.slice(7)}`;
  };

  const finalizeInvite = async (telClean: string) => {
    const { data: rpcRes, error: rpcErr } = await supabase.rpc("accept_leader_invite", {
      p_token: token,
      p_telefone: telClean || null,
    });

    if (rpcErr || !rpcRes?.success) {
      throw new Error(rpcRes?.message || rpcErr?.message || "Não foi possível ativar sua liderança.");
    }

    sessionStorage.setItem("kefel_show_install_guide", "1");
    await refreshProfile();
    showToast("Bem-vindo(a), Líder! Seu acesso foi ativado.");
    navigate("/gestao", { replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invite || !token) return;
    setError(null);
    setInfoMsg(null);
    setSubmitting(true);

    const telClean = telefone.replace(/\D/g, "");
    const emailClean = email.trim().toLowerCase();

    try {
      // Se já estiver logado, apenas aceita o convite diretamente
      if (user) {
        await finalizeInvite(telClean);
        return;
      }

      // Tenta criar conta com e-mail e senha
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: emailClean,
        password,
        options: {
          data: {
            nome: invite.nome,
            celula_id: invite.celula_id || null,
            telefone: telClean || null,
          },
          emailRedirectTo: `${window.location.origin}/convite-lider/${token}`,
        },
      });

      if (signUpErr) {
        if (signUpErr.message.includes("already registered")) {
          // Se já tem conta com esse e-mail, tenta login com a senha informada
          const { error: signInErr } = await supabase.auth.signInWithPassword({
            email: emailClean,
            password,
          });
          if (signInErr) {
            throw new Error("Este e-mail já está cadastrado. Digite sua senha correta para ativar o convite.");
          }
          await finalizeInvite(telClean);
          return;
        }
        throw new Error(signUpErr.message);
      }

      if (data.session) {
        await finalizeInvite(telClean);
      } else {
        setInfoMsg(
          "Conta criada! Confirme seu e-mail na caixa de entrada e depois abra este link novamente para ativar sua liderança."
        );
      }
    } catch (err: any) {
      setError(err?.message || "Erro ao concluir cadastro.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInvite) {
    return (
      <div className="min-h-dvh bg-ambient flex items-center justify-center">
        <Loader2 className="animate-spin text-[#1B3B6B] dark:text-blue-400" size={30} />
      </div>
    );
  }

  if (inviteError || !invite) {
    return (
      <div className="min-h-dvh bg-ambient flex items-center justify-center px-4">
        <div className="max-w-md w-full card-premium rounded-3xl p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
            <AlertCircle size={28} />
          </div>
          <h1 className="font-heading text-xl font-extrabold text-slate-900 dark:text-white">
            Convite indisponível
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">{inviteError}</p>
          <Link
            to="/login"
            className="inline-flex items-center justify-center px-6 py-3 rounded-2xl btn-premium text-sm font-bold"
          >
            Ir para o Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-ambient flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        {/* Hero Convite */}
        <div className="hero-celestial rounded-[2rem] p-6 text-white text-center relative overflow-hidden">
          <div className="w-14 h-14 rounded-2xl bg-amber-400/20 border border-amber-300/30 text-amber-300 flex items-center justify-center mx-auto mb-3 shadow-lg">
            <ShieldCheck size={28} />
          </div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300">
            Convite de Liderança
          </p>
          <h1 className="font-heading text-2xl font-extrabold mt-1.5">
            Olá, {invite.nome}!
          </h1>
          <p className="text-xs text-blue-100/90 mt-2 leading-relaxed">
            Você foi convidado(a) para liderar no aplicativo <strong>Kefel Discipulado</strong>.
          </p>

          {invite.kefel_celulas && (
            <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 border border-white/15 text-xs font-bold">
              <Users size={14} className="text-amber-300" />
              <span>{invite.kefel_celulas.nome}</span>
            </div>
          )}
        </div>

        {/* Form */}
        <div className="card-premium rounded-[2rem] p-6 sm:p-7 space-y-5">
          <div>
            <h2 className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
              {user ? "Confirmar ativação" : "Crie seu acesso de Líder"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {user
                ? `Você já está conectado como ${user.email}. Confirme abaixo para assumir a célula.`
                : "Cadastre seu e-mail e senha para entrar no painel da sua célula."}
            </p>
          </div>

          {infoMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-start gap-2">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-300 text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {!user && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Seu e-mail
                  </label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="lider@email.com"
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
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                WhatsApp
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

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-2xl btn-premium font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <>
                  <span>Ativar meu acesso de Líder</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
