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

/**
 * Nomes que o líder já colocou nos relatórios e no pré-cadastro da célula.
 * Lança erro se não conseguir carregar.
 */
export async function loadCellNames(celulaId: string): Promise<NomeDaCelula[]> {
  const { data, error } = await supabase.rpc("kefel_nomes_da_celula", { p_celula_id: celulaId });
  if (error) throw error;
  return (data || []) as NomeDaCelula[];
}

/** Salva o cadastro no perfil do usuário logado. Pode ser repetido sem duplicar nada. */
export async function saveMemberSignup(c: CadastroMembro): Promise<string | null> {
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
  if (error) return error.message;
  return data?.success ? null : data?.message || "Não foi possível salvar o cadastro.";
}
