import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { AUTH_STORAGE_KEY, supabase, type KefelProfile, type KefelRole, type LastBibleReading } from "@/lib/supabase";
import { saveMemberSignup, type CadastroMembro } from "@/lib/memberSignup";
import { keepStorage } from "@/lib/pwa";
import { motion, AnimatePresence } from "motion/react";
import { CheckCircle2, AlertCircle, Info } from "lucide-react";

const MASTER_EMAIL = "antonycorp11@gmail.com";

// Último perfil carregado: abre o app na hora, mesmo sem internet
const PROFILE_CACHE_KEY = "kefel_profile_cache";
// Marca que este aparelho já teve uma conta (mostra "Entrar" em vez de "Primeiro acesso")
export const KNOWN_DEVICE_KEY = "kefel_ja_entrou";

function readCachedProfile(): KefelProfile | null {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_CACHE_KEY) || "null");
  } catch {
    return null;
  }
}

interface AuthResult {
  success: boolean;
  emailInUse?: boolean;
  message?: string;
  needsEmailConfirmation?: boolean;
}

interface AuthContextType {
  user: KefelProfile | null;
  loading: boolean;
  offline: boolean;
  login: (email: string, password: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
  register: (params: {
    email: string;
    password: string;
    cadastro: CadastroMembro;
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

type AuthUserLike = { id: string; email?: string; user_metadata?: Record<string, any> };

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<KefelProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, type: "success" | "error" | "info" = "success") => {
    setToast({ message, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  }, []);

  // Lança erro em falha de rede/banco; null significa que o perfil não existe
  const loadProfile = useCallback(async (userId: string): Promise<KefelProfile | null> => {
    const { data, error } = await supabase
      .from("kefel_profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (error) throw error;
    return data as KefelProfile | null;
  }, []);

  const resolveProfile = useCallback(
    async (authUser: AuthUserLike): Promise<KefelProfile | null> => {
      const emailClean = (authUser.email || "").trim().toLowerCase();
      const meta = authUser.user_metadata || {};
      let profile = await loadProfile(authUser.id);

      if (!profile) {
        // Cria perfil padrão com segurança (sempre 'membro', exceto e-mail master configurado).
        // ignoreDuplicates: nunca sobrescreve um perfil que já existe.
        const role: KefelRole = emailClean === MASTER_EMAIL ? "master" : "membro";
        const { error } = await supabase.from("kefel_profiles").upsert(
          {
            id: authUser.id,
            email: emailClean,
            nome: meta.nome?.trim() || emailClean.split("@")[0] || "Membro",
            role,
            celula_id: meta.celula_id || null,
            telefone: meta.telefone || null,
            tempo_leitura_total: 0,
            cultos_presenca: 0,
            celulas_presenca: 0,
            badges: [],
          },
          { onConflict: "id", ignoreDuplicates: true }
        );
        if (error) throw error;
        profile = await loadProfile(authUser.id);
      }

      // Cadastro do chat ainda não gravado (conta nova, e-mail confirmado depois ou queda de internet)
      const cadastro = meta.cadastro as CadastroMembro | undefined;
      if (profile && cadastro && !profile.data_nascimento) {
        const saveError = await saveMemberSignup(authUser.id, cadastro);
        if (saveError) console.error("[Auth] Cadastro será salvo na próxima abertura:", saveError);
        else profile = await loadProfile(authUser.id);
      }

      return profile;
    },
    [loadProfile]
  );

  // Evita criar/completar o mesmo perfil duas vezes ao mesmo tempo
  const pendingProfile = useRef<{ id: string; promise: Promise<KefelProfile | null> } | null>(null);
  const ensureProfile = useCallback(
    (authUser: AuthUserLike): Promise<KefelProfile | null> => {
      if (pendingProfile.current?.id === authUser.id) return pendingProfile.current.promise;
      const promise = resolveProfile(authUser).finally(() => {
        pendingProfile.current = null;
      });
      pendingProfile.current = { id: authUser.id, promise };
      return promise;
    },
    [resolveProfile]
  );

  const refreshProfile = useCallback(async () => {
    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (!authUser) return;
    try {
      const profile = await loadProfile(authUser.id);
      if (profile) setUser(profile);
    } catch (err: any) {
      console.error("[Auth] Erro ao atualizar perfil:", err?.message || err);
    }
  }, [loadProfile]);

  useEffect(() => {
    if (!user) return;
    try {
      localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(user));
      localStorage.setItem(KNOWN_DEVICE_KEY, "1");
    } catch {
      // Armazenamento cheio ou bloqueado: o app continua funcionando sem cache
    }
  }, [user]);

  useEffect(() => {
    if (user?.id) keepStorage();
  }, [user?.id]);

  useEffect(() => {
    let mounted = true;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let entered = false;

    const enterWithCache = (cached: KefelProfile) => {
      if (entered) return;
      entered = true;
      setUser(cached);
      setLoading(false);
    };

    const initSession = async () => {
      const cached = readCachedProfile();
      // Entra direto com o último perfil e confere a sessão em segundo plano.
      // Sem esperar getSession: sem internet, renovar o token leva até 30s.
      if (cached && localStorage.getItem(AUTH_STORAGE_KEY)) enterWithCache(cached);
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (!mounted) return;

        if (!session?.user) {
          // Sem internet para renovar a sessão: ela continua salva, então não pede login
          if (error && isAuthRetryableFetchError(error)) {
            throw error;
          }
          setUser(null);
          setLoading(false);
          return;
        }

        const profile = await ensureProfile(session.user);
        if (!mounted) return;
        setOffline(false);
        setUser(profile);
        setLoading(false);
      } catch (err) {
        console.error("[Auth] Erro ao inicializar sessão:", err);
        // Falha de conexão não é logout: tenta de novo em vez de mostrar o login
        if (mounted) {
          setOffline(true);
          retryTimer = setTimeout(initSession, 3000);
        }
      }
    };

    initSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        localStorage.removeItem(PROFILE_CACHE_KEY);
        if (mounted) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      if (session?.user && (event === "SIGNED_IN" || event === "USER_UPDATED" || event === "TOKEN_REFRESHED")) {
        // Defer DB fetch to avoid Supabase auth lock deadlocks
        setTimeout(async () => {
          try {
            const profile = await ensureProfile(session.user);
            if (mounted && profile) {
              setUser(profile);
              setLoading(false);
            }
          } catch (err: any) {
            console.error("[Auth] Erro ao atualizar perfil:", err?.message || err);
          }
        }, 0);
      }
    });

    return () => {
      mounted = false;
      clearTimeout(retryTimer);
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
      try {
        setUser(await ensureProfile(data.user));
      } catch {
        return { success: false, message: "Sem conexão. Verifique sua internet e tente de novo." };
      }
    }

    return { success: true };
  };

  const register = async ({
    email,
    password,
    cadastro,
  }: {
    email: string;
    password: string;
    cadastro: CadastroMembro;
  }): Promise<AuthResult> => {
    // As respostas vão junto com a conta: mesmo que falte confirmar o e-mail
    // ou a internet caia, ensureProfile grava o cadastro na próxima entrada.
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: {
          nome: cadastro.nome,
          celula_id: cadastro.celula_id,
          telefone: cadastro.telefone,
          cadastro,
        },
        emailRedirectTo: window.location.origin,
      },
    });

    if (error) {
      if (error.message.includes("already registered")) {
        return { success: false, emailInUse: true, message: "Este e-mail já tem cadastro." };
      }
      if (isAuthRetryableFetchError(error)) {
        return { success: false, message: "Sem conexão. Verifique sua internet e tente de novo." };
      }
      return { success: false, message: (error as Error).message };
    }

    if (!data.session) {
      // Com confirmação de e-mail ligada, o Supabase devolve identities vazio se o e-mail já existe
      if (data.user && data.user.identities?.length === 0) {
        return { success: false, emailInUse: true, message: "Este e-mail já tem cadastro." };
      }
      return {
        success: true,
        needsEmailConfirmation: true,
        message: "Conta criada! Confirme pelo link que enviamos ao seu e-mail e depois entre.",
      };
    }

    try {
      setUser(await ensureProfile(data.session.user));
    } catch (err: any) {
      // A conta existe e a sessão está salva; o perfil é criado assim que a conexão voltar
      console.error("[Auth] Erro ao criar perfil:", err?.message || err);
      return { success: false, message: "Sua conta foi criada, mas a conexão caiu. Feche e abra o app para concluir." };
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
    // Só neste aparelho: o padrão do Supabase derruba a sessão de todos os outros
    await supabase.auth.signOut({ scope: "local" });
    localStorage.removeItem("kefel_member_data");
    localStorage.removeItem(PROFILE_CACHE_KEY);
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
        offline,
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
