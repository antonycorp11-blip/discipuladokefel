import { supabase, type KefelCelula, type KefelProfile } from "@/lib/supabase";

/** Link do cadastro em chat. Sem célula, a pessoa escolhe a dela na conversa. */
export function signupLink(celulaId?: string): string {
  const params = new URLSearchParams({ modo: "cadastro" });
  if (celulaId) params.set("celula", celulaId);
  return `${window.location.origin}/login?${params}`;
}

export function shareSignupOnWhatsApp(celula?: Pick<KefelCelula, "id" | "nome"> | null) {
  const nomeCelula = celula?.nome.trim();
  const msg =
    `Paz! 🙌\n\n` +
    `Faça seu cadastro no app *Kefel Discipulado*${nomeCelula ? `, na célula *${nomeCelula}*` : ""}. Leva 1 minuto:\n\n` +
    `1. Toque no link\n` +
    `2. Salve o app no celular (o link mostra como)\n` +
    `3. Abra o app, toque no seu nome e complete seus dados\n\n` +
    signupLink(celula?.id);
  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, "_blank");
}

/** Células para as quais a pessoa pode convidar: todas (master) ou as dela (líder) */
export async function loadInvitableCells(user: KefelProfile): Promise<KefelCelula[]> {
  const { data, error } = await supabase.from("kefel_celulas").select("*").order("nome");
  if (error) throw error;
  const all = (data || []) as KefelCelula[];
  return user.role === "master" ? all : all.filter((c) => c.lider_id === user.id || c.id === user.celula_id);
}

// Guarda a célula do link: no Android o app salvo enxerga isto e já abre na célula certa
const INVITED_CELL_KEY = "kefel_celula_convite";
export const getInvitedCell = () => localStorage.getItem(INVITED_CELL_KEY) || undefined;
export const setInvitedCell = (id: string) => localStorage.setItem(INVITED_CELL_KEY, id);
export const clearInvitedCell = () => localStorage.removeItem(INVITED_CELL_KEY);
