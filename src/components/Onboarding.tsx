import { SignupChat } from "./SignupChat";
import { useAuth } from "@/context/AuthContext";

/** Conta já criada, mas sem célula: completa os dados no mesmo chat do cadastro */
export function Onboarding({ onSkip }: { onSkip: () => void }) {
  const { user, logout } = useAuth();
  if (!user) return null;
  return <SignupChat existingUser={user} onSkip={onSkip} onExit={logout} />;
}
