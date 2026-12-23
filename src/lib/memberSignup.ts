import { supabase } from "@/lib/supabase";

/** Respostas do chat de cadastro, também guardadas nos metadados da conta */
export interface CadastroMembro {
  nome: string;
  celula_id: string | null;
  nome_relatorio: string | null;
  convite_id: string | null;
  data_nascimento: string;
  batizado: boolean;
  cursao: boolean;
  ctl: boolean;
  telefone: string | null;
}

export interface NomeDaCelula {
  nome: string;
  convite_id: string | null;
  ja_cadastrado: boolean;
}

export const normalizeName = (s: string) =>
  (s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

const functionMissing = (error: { code?: string } | null) =>
  error?.code === "PGRST202" || error?.code === "42883";

/**
 * Nomes que o líder já colocou nos relatórios e no pré-cadastro da célula.
 * Lança erro se não conseguir carregar.
 */
export async function loadCellNames(celulaId: string): Promise<NomeDaCelula[]> {
  const { data, error } = await supabase.rpc("kefel_nomes_da_celula", { p_celula_id: celulaId });
  if (!error) return (data || []) as NomeDaCelula[];
  if (!functionMissing(error)) throw error;

  // supabase_v3_cadastro_chat.sql ainda não foi executado: monta a lista por aqui
  const [profiles, invites, reports] = await Promise.all([
    supabase.from("kefel_profiles").select("nome").eq("celula_id", celulaId),
    supabase
      .from("kefel_membros_convites")
      .select("id, nome")
      .eq("celula_id", celulaId)
      .is("claimed_by", null),
    supabase.from("kefel_relatorios").select("presentes_nomes").eq("celula_id", celulaId),
  ]);
  if (reports.error && invites.error) throw reports.error;

  const map = new Map<string, NomeDaCelula>();
  const add = (nome: string, convite_id: string | null, ja_cadastrado: boolean) => {
    const key = normalizeName(nome);
    if (key && !map.has(key)) map.set(key, { nome: nome.trim(), convite_id, ja_cadastrado });
  };
  (profiles.data || []).forEach((p) => add(p.nome, null, true));
  (invites.data || []).forEach((i) => add(i.nome, i.id, false));
  (reports.data || []).forEach((r) => {
    if (Array.isArray(r.presentes_nomes)) r.presentes_nomes.forEach((n: string) => add(n, null, false));
  });

  return [...map.values()].sort(
    (a, b) => Number(a.ja_cadastrado) - Number(b.ja_cadastrado) || a.nome.localeCompare(b.nome, "pt-BR")
  );
}

/** Salva o cadastro no perfil do usuário logado. Pode ser repetido sem duplicar nada. */
export async function saveMemberSignup(userId: string, c: CadastroMembro): Promise<string | null> {
  const { data, error } = await supabase.rpc("kefel_concluir_cadastro", {
    p_nome: c.nome,
    p_celula_id: c.celula_id,
    p_nome_relatorio: c.nome_relatorio,
    p_convite_id: c.convite_id,
    p_data_nascimento: c.data_nascimento,
    p_batizado: c.batizado,
    p_cursao: c.cursao,
    p_ctl: c.ctl,
    p_telefone: c.telefone,
  });
  if (!error) return data?.success ? null : data?.message || "Não foi possível salvar o cadastro.";
  if (!functionMissing(error)) return error.message;

  // Sem o SQL novo: vincula o convite pelo caminho antigo e atualiza o perfil
  if (c.convite_id) {
    await supabase.rpc("claim_member_invite", {
      p_invite_id: c.convite_id,
      p_telefone: c.telefone,
    });
  }
  const { data: current, error: readError } = await supabase
    .from("kefel_profiles")
    .select("badges")
    .eq("id", userId)
    .single();
  if (readError) return readError.message;

  const badges = new Set<string>(Array.isArray(current.badges) ? current.badges : []);
  if (c.cursao) badges.add("cursao");
  if (c.ctl) badges.add("ctl");

  const { error: updateError } = await supabase
    .from("kefel_profiles")
    .update({
      nome: c.nome,
      ...(c.celula_id ? { celula_id: c.celula_id } : {}),
      data_nascimento: c.data_nascimento,
      batizado: c.batizado,
      badges: [...badges],
      ...(c.telefone ? { telefone: c.telefone } : {}),
    })
    .eq("id", userId);
  return updateError?.message || null;
}
