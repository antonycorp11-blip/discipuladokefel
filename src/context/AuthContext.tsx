import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { supabase, type KefelProfile, type KefelRole, type LastBibleReading } from "@/lib/supabase";
import { motion, AnimatePresence } from "motion/react";
import { CheckCircle2, AlertCircle, Info } from "lucide-react";

const MASTER_EMAIL = "antonycorp11@gmail.com";

interface AuthResult {
  success: boolean;
  message?: string;
  needsEmailConfirmation?: boolean;
}

interface AuthContextType {
  user: KefelProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
  register: (params: {
    nome: string;
    email: string;
    password: string;
    celulaId?: string | null;
    telefone?: string;
  }) => Promise<AuthResult>;
  resetPassword: (email: string) => Promise<AuthResult>;
  updateReadingTime: (
    seconds: number,
    livroNome: string,
    capitulo: number,
    bookId?: string,
    version?: "ara" | "ntlh" | "mensagem"
  ) => Promise<void>;
  refreshProfile: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<KefelProfile | null>>;
  deleteProfile: (id: string) => Promise<{ success: boolean }>;
  promoteToLeader: (userId: string, celulaId: string) => Promise<{ success: boolean }>;
  updateUserRole: (userId: string, role: KefelRole) => Promise<{ success: boolean }>;
  showToast: (message: string, type?: "success" | "error" | "info") => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<KefelProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, type: "success" | "error" | "info" = "success") => {
    setToast({ message, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const loadProfile = useCallback(async (userId: string): Promise<KefelProfile | null> => {
    const { data, error } = await supabase
      .from("kefel_profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.error("[Auth] Erro ao buscar perfil:", error.message);
      return null;
    }
    return data as KefelProfile | null;
  }, []);

  const ensureProfile = useCallback(
    async (authUser: { id: string; email?: string; user_metadata?: Record<string, any> }): Promise<KefelProfile | null> => {
      const existing = await loadProfile(authUser.id);
      if (existing) return existing;

      // Cria perfil padrão com segurança (sempre 'membro', exceto e-mail master configurado)
      const emailClean = (authUser.email || "").trim().toLowerCase();
      const role: KefelRole = emailClean === MASTER_EMAIL ? "master" : "membro";
      const nome =
        authUser.user_metadata?.nome?.trim() ||
        emailClean.split("@")[0] ||
        "Membro";
      const celulaId = authUser.user_metadata?.celula_id || null;
      const telefone = authUser.user_metadata?.telefone || null;

      const { data: created, error } = await supabase
        .from("kefel_profiles")
        .upsert(
          {
            id: authUser.id,
            email: emailClean,
            nome,
            role,
            celula_id: celulaId,
            telefone,
            tempo_leitura_total: 0,
            cultos_presenca: 0,
            celulas_presenca: 0,
            badges: [],
          },
          { onConflict: "id" }
        )
        .select("*")
        .single();

      if (error) {
        console.error("[Auth] Erro ao criar perfil automático:", error.message);
        if (emailClean === MASTER_EMAIL) {
          return {
            id: authUser.id,
            email: emailClean,
            nome: nome || "Master",
            role: "master",
            tempo_leitura_total: 0,
          };
        }
        return null;
      }

      return created as KefelProfile;
    },
    [loadProfile]
  );

  const refreshProfile = useCallback(async () => {
    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (authUser) {
      const profile = await loadProfile(authUser.id);
      if (profile) setUser(profile);
    }
  }, [loadProfile]);

  useEffect(() => {
    let mounted = true;

    const initSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!mounted) return;
        if (session?.user) {
          const profile = await ensureProfile(session.user);
          if (mounted) setUser(profile);
        } else {
          setUser(null);
        }
      } catch (err) {
        console.error("[Auth] Erro ao inicializar sessão:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    initSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session?.user) {
        if (mounted) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      if (event === "SIGNED_IN" || event === "USER_UPDATED" || event === "TOKEN_REFRESHED") {
        // Defer DB fetch to avoid Supabase auth lock deadlocks
        setTimeout(async () => {
          const profile = await ensureProfile(session.user);
          if (mounted) {
            setUser(profile);
            setLoading(false);
          }
        }, 0);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [ensureProfile]);

  const login = async (email: string, password: string): Promise<AuthResult> => {
    const emailClean = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: emailClean,
      password,
    });

    if (error) {
      if (error.message.includes("Invalid login")) {
        return { success: false, message: "E-mail ou senha incorretos." };
      }
      if (error.message.includes("Email not confirmed")) {
        return { success: false, message: "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada ou spam." };
      }
      return { success: false, message: error.message };
    }

    if (data.user) {
      const profile = await ensureProfile(data.user);
      setUser(profile);
    }

    return { success: true };
  };

  const register = async ({
    nome,
    email,
    password,
    celulaId,
    telefone,
  }: {
    nome: string;
    email: string;
    password: string;
    celulaId?: string | null;
    telefone?: string;
  }): Promise<AuthResult> => {
    const emailClean = email.trim().toLowerCase();
    const telClean = (telefone || "").replace(/\D/g, "") || null;
    const nomeClean = nome.trim();

    if (!nomeClean) return { success: false, message: "Informe seu nome completo." };
    if (password.length < 6) return { success: false, message: "A senha deve ter no mínimo 6 caracteres." };

    const { data, error } = await supabase.auth.signUp({
      email: emailClean,
      password,
      options: {
        data: {
          nome: nomeClean,
          celula_id: celulaId || null,
          telefone: telClean,
        },
        emailRedirectTo: window.location.origin,
      },
    });

    if (error) {
      if (error.message.includes("already registered") || error.message.includes("User already registered")) {
        return { success: false, message: "Este e-mail já está cadastrado. Tente entrar na sua conta." };
      }
      return { success: false, message: error.message };
    }

    if (data.user) {
      const role: KefelRole = emailClean === MASTER_EMAIL ? "master" : "membro";
      const { data: profileData, error: insErr } = await supabase
        .from("kefel_profiles")
        .upsert(
          {
            id: data.user.id,
            email: emailClean,
            nome: nomeClean,
            role,
            celula_id: celulaId || null,
            telefone: telClean,
            tempo_leitura_total: 0,
            cultos_presenca: 0,
            celulas_presenca: 0,
            badges: [],
          },
          { onConflict: "id" }
        )
        .select("*")
        .maybeSingle();

      if (insErr) {
        console.warn("[Auth] Perfil será criado após confirmação:", insErr.message);
      }

      if (data.session && profileData) {
        setUser(profileData as KefelProfile);
        return { success: true };
      }

      if (!data.session) {
        return {
          success: true,
          needsEmailConfirmation: true,
          message: "Conta criada! Verifique seu e-mail para confirmar o cadastro e depois faça login.",
        };
      }
    }

    return { success: true };
  };

  const resetPassword = async (email: string): Promise<AuthResult> => {
    const emailClean = email.trim().toLowerCase();
    if (!emailClean) return { success: false, message: "Informe seu e-mail." };

    const { error } = await supabase.auth.resetPasswordForEmail(emailClean, {
      redirectTo: `${window.location.origin}/login`,
    });

    if (error) return { success: false, message: error.message };
    return {
      success: true,
      message: "Enviamos um link de redefinição para o seu e-mail.",
    };
  };

  const logout = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem("kefel_member_data");
    setUser(null);
  };

  // Salvar tempo de leitura (usado pelo leitor da Bíblia em tempo real)
  const lastUpdateRef = useRef<number>(0);
  const userRef = useRef<KefelProfile | null>(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const updateReadingTime = useCallback(
    async (
      seconds: number,
      livroNome: string,
      capitulo: number,
      bookId?: string,
      version?: "ara" | "ntlh" | "mensagem"
    ) => {
      const currentUser = userRef.current;
      if (!currentUser || seconds <= 0) return;

      const now = Date.now();
      if (now - lastUpdateRef.current < 800) return;
      lastUpdateRef.current = now;

      try {
        // Busca total e streak atuais do banco
        const { data: latest } = await supabase
          .from("kefel_profiles")
          .select("tempo_leitura_total, streak_days, last_reading_date")
          .eq("id", currentUser.id)
          .maybeSingle();

        const baseTotal = latest?.tempo_leitura_total ?? currentUser.tempo_leitura_total ?? 0;
        const nextTotal = baseTotal + seconds;

        // Calcula ofensiva (dias seguidos de leitura)
        const nowDate = new Date();
        const todayStr = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, "0")}-${String(nowDate.getDate()).padStart(2, "0")}`;
        const yest = new Date(nowDate);
        yest.setDate(nowDate.getDate() - 1);
        const yestStr = `${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(2, "0")}-${String(yest.getDate()).padStart(2, "0")}`;

        const prevDate = latest?.last_reading_date ?? currentUser.last_reading_date;
        const prevStreak = latest?.streak_days ?? currentUser.streak_days ?? 0;
        let nextStreak = prevStreak;
        if (prevDate === todayStr) {
          nextStreak = Math.max(prevStreak, 1);
        } else if (prevDate === yestStr) {
          nextStreak = prevStreak + 1;
        } else {
          nextStreak = 1;
        }

        const updatePayload: Record<string, any> = {
          tempo_leitura_total: nextTotal,
          streak_days: nextStreak,
          last_reading_date: todayStr,
        };

        if (bookId) {
          const progressKey: LastBibleReading = {
            bookId,
            chapter: capitulo,
            ...(version ? { version } : {}),
          };
          updatePayload.last_bible_reading = progressKey;
        }

        setUser((prev) =>
          prev
            ? {
                ...prev,
                tempo_leitura_total: nextTotal,
                streak_days: nextStreak,
                last_reading_date: todayStr,
                ...(bookId ? { last_bible_reading: updatePayload.last_bible_reading } : {}),
              }
            : prev
        );

        const [profileRes, logRes] = await Promise.all([
          supabase.from("kefel_profiles").update(updatePayload).eq("id", currentUser.id),
          supabase.from("kefel_leitura_logs").insert({
            user_id: currentUser.id,
            livro: livroNome,
            capitulo,
            tempo_segundos: seconds,
          }),
        ]);

        if (profileRes.error) {
          console.error("[ReadingTime] Erro no perfil:", profileRes.error.message);
        }
        if (logRes.error) {
          console.error("[ReadingTime] Erro no log:", logRes.error.message);
        }
      } catch (err: any) {
        console.error("[ReadingTime] Falha crítica:", err?.message || err);
      }
    },
    []
  );

  const deleteProfile = async (id: string) => {
    const { error } = await supabase.from("kefel_profiles").delete().eq("id", id);
    if (error) {
      console.error("Erro ao deletar perfil:", error.message);
      return { success: false };
    }
    return { success: true };
  };

  const promoteToLeader = async (userId: string, celulaId: string) => {
    const { error: profileError } = await supabase
      .from("kefel_profiles")
      .update({ role: "lider", celula_id: celulaId })
      .eq("id", userId);

    if (profileError) return { success: false };

    const { error: cellError } = await supabase
      .from("kefel_celulas")
      .update({ lider_id: userId })
      .eq("id", celulaId);

    if (cellError) return { success: false };
    return { success: true };
  };

  const updateUserRole = async (userId: string, role: KefelRole) => {
    const { error } = await supabase
      .from("kefel_profiles")
      .update({ role })
      .eq("id", userId);
    if (error) return { success: false };
    return { success: true };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        register,
        resetPassword,
        updateReadingTime,
        refreshProfile,
        setUser,
        deleteProfile,
        promoteToLeader,
        updateUserRole,
        showToast,
      }}
    >
      {children}

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className="fixed bottom-24 md:bottom-6 left-4 right-4 md:left-auto md:right-6 z-[2000] pointer-events-none flex justify-center md:justify-end"
          >
            <div
              className={`px-4 py-3 rounded-2xl shadow-xl border backdrop-blur-md flex items-center gap-3 max-w-sm w-full md:w-auto ${
                toast.type === "success"
                  ? "bg-emerald-950/95 border-emerald-500/30 text-emerald-100"
                  : toast.type === "error"
                  ? "bg-rose-950/95 border-rose-500/30 text-rose-100"
                  : "bg-slate-900/95 border-slate-700 text-slate-100"
              }`}
            >
              {toast.type === "success" ? (
                <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
              ) : toast.type === "error" ? (
                <AlertCircle size={18} className="text-rose-400 shrink-0" />
              ) : (
                <Info size={18} className="text-sky-400 shrink-0" />
              )}
              <p className="text-xs font-semibold leading-snug">{toast.message}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}

export const MASTER_EMAIL_CONST = MASTER_EMAIL;
