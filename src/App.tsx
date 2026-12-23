import { useEffect, useRef, useState } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { Layout } from "./components/Layout";
import { Home } from "./components/Home";
import BibleReader from "./components/BibleReader";
import { Ranking } from "./components/Ranking";
import { PrayerWall } from "./components/PrayerWall";
import Events from "./components/Events";
import { Profile } from "./components/Profile";
import { Login } from "./components/Login";
import { Onboarding } from "./components/Onboarding";
import { ManagementHub } from "./components/ManagementHub";
import { ReportFill } from "./components/ReportFill";
import { LeaderInviteAccept } from "./components/LeaderInviteAccept";
import { CultoCheckinAccept } from "./components/CultoCheckinAccept";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { DarkModeProvider } from "./context/DarkModeContext";
import { supabase } from "./lib/supabase";

function LoadingScreen({ offline }: { offline: boolean }) {
  return (
    <div className="min-h-dvh bg-ambient flex flex-col items-center justify-center gap-4">
      <div className="w-20 h-20 rounded-3xl hero-celestial p-3.5 flex items-center justify-center animate-pulse">
        <img src="/logo-mark.png" alt="Kefel" className="w-full h-full object-contain" />
      </div>
      <p className="text-slate-400 text-sm font-medium">
        {offline || !navigator.onLine ? "Sem conexão. Tentando de novo..." : "Carregando..."}
      </p>
    </div>
  );
}

function AppRoutes() {
  const { user, loading, offline } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [skippedOnboarding, setSkippedOnboarding] = useState(false);

  useEffect(() => {
    if (user && (location.pathname === "/" || location.pathname === "/login")) {
      const redirect = sessionStorage.getItem("redirectAfterLogin");
      if (redirect) {
        sessionStorage.removeItem("redirectAfterLogin");
        navigate(redirect, { replace: true });
      }
    }
  }, [user, location.pathname, navigate]);

  if (loading) return <LoadingScreen offline={offline} />;

  // Rotas públicas especiais
  if (location.pathname.startsWith("/relatorio/")) {
    return (
      <Routes>
        <Route path="/relatorio/:tipo" element={<ReportFill />} />
      </Routes>
    );
  }

  if (location.pathname.startsWith("/convite-lider/")) {
    return (
      <Routes>
        <Route path="/convite-lider/:token" element={<LeaderInviteAccept />} />
      </Routes>
    );
  }

  if (!user) {
    if (location.pathname !== "/login" && location.pathname !== "/") {
      sessionStorage.setItem("redirectAfterLogin", location.pathname + location.search);
    }
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  if (
    !user.celula_id &&
    !user.data_nascimento &&
    user.role !== "master" &&
    !skippedOnboarding &&
    !location.pathname.startsWith("/checkin-culto/")
  ) {
    return <Onboarding onSkip={() => setSkippedOnboarding(true)} />;
  }

  return (
    <Routes>
      <Route path="/checkin-culto/:codigo" element={<CultoCheckinAccept />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/biblia" element={<BibleReader />} />
        <Route path="/biblia-leitura" element={<Navigate to="/biblia" replace />} />
        <Route path="/ranking" element={<Ranking />} />
        <Route path="/oracao" element={<PrayerWall />} />
        <Route path="/eventos" element={<Events />} />
        <Route path="/perfil" element={<Profile />} />
        <Route path="/perfil/:id" element={<Profile />} />
        <Route path="/gestao" element={<ManagementHub />} />

        {/* Redirecionamento de rotas antigas */}
        <Route path="/relatorios" element={<Navigate to="/gestao?tab=relatorios" replace />} />
        <Route path="/admin-relatorios" element={<Navigate to="/gestao?tab=relatorios" replace />} />
        <Route path="/admin-analise" element={<Navigate to="/gestao?tab=analise" replace />} />
        <Route path="/celulas" element={<Navigate to="/gestao?tab=celulas" replace />} />
        <Route path="/usuarios" element={<Navigate to="/gestao?tab=usuarios" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

function pushToOneSignal(callback: (os: any) => void) {
  const win = window as any;
  win.OneSignalDeferred = win.OneSignalDeferred || [];
  win.OneSignalDeferred.push(callback);
}

function OneSignalHandler() {
  const { user } = useAuth();
  const initDone = useRef(false);

  useEffect(() => {
    if (initDone.current) return;
    initDone.current = true;
    const appId = import.meta.env.VITE_ONESIGNAL_APP_ID as string | undefined;
    if (!appId) return;

    pushToOneSignal(async (os) => {
      try {
        await os.init({
          appId,
          allowLocalhostAsSecureOrigin: true,
          serviceWorkerPath: "/OneSignalSDKWorker.js",
          notifyButton: { enable: false },
        });
      } catch (e) {
        console.warn("[OneSignal] Erro na inicialização:", e);
      }
    });
  }, []);

  useEffect(() => {
    if (!user?.id) return;

    pushToOneSignal(async (os) => {
      try {
        if (!os?.login) return;
        await os.login(user.id);
        if (os.User) {
          os.User.addTag("role", user.role);
          if (user.celula_id) os.User.addTag("celula_id", String(user.celula_id));
        }
        const pushId = os.User?.PushSubscription?.id;
        if (pushId) {
          await supabase.from("kefel_profiles").update({ push_token: pushId }).eq("id", user.id);
        }
      } catch (e: any) {
        console.warn("[OneSignal] Erro na sincronização:", e?.message);
      }
    });
  }, [user?.id, user?.role, user?.celula_id]);

  return null;
}

export default function App() {
  return (
    <DarkModeProvider>
      <AuthProvider>
        <OneSignalHandler />
        <Router>
          <AppRoutes />
        </Router>
      </AuthProvider>
    </DarkModeProvider>
  );
}
