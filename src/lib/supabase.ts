import { createClient } from '@supabase/supabase-js';

// Endereço e chave pública do projeto (a chave "publishable" é feita para ficar no
// app: quem protege os dados são as regras de acesso do banco). Ficam aqui, e não
// nas variáveis antigas VITE_SUPABASE_*, que na Vercel ainda apontam para o banco anterior.
const SUPABASE_URL =
  import.meta.env.VITE_KEFEL_SUPABASE_URL || 'https://ojfnqcajbhvlqtprrfxg.supabase.co';
const SUPABASE_KEY =
  import.meta.env.VITE_KEFEL_SUPABASE_KEY || 'sb_publishable_bdYCu6R2RfBGK0IYfUqKmg_yEdGl_8V';

// Nome novo de propósito: a sessão do banco anterior não vale neste
export const AUTH_STORAGE_KEY = 'kefel_auth_v3';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: AUTH_STORAGE_KEY,
  },
});

export type KefelRole = 'master' | 'lider' | 'membro';

export interface LastBibleReading {
  bookId: string;
  chapter: number;
  version?: 'ara' | 'ntlh' | 'mensagem';
}

export interface KefelProfile {
  id: string;
  nome: string;
  email: string;
  role: KefelRole;
  celula_id?: string | null;
  telefone?: string | null;
  data_nascimento?: string | null;
  batizado?: boolean;
  tempo_leitura_total: number;
  avatar_url?: string | null;
  bible_progress?: string[] | null;
  last_bible_reading?: LastBibleReading | null;
  reading_achievements?: string[] | null;
  reading_plans?: Record<string, number[]> | null;
  streak_days?: number;
  last_reading_date?: string | null;
  push_token?: string | null;
  cultos_presenca?: number;
  celulas_presenca?: number;
  last_culto_claim?: string | null;
  badges?: string[] | null;
  created_at?: string;
}

export interface KefelCelula {
  id: string;
  nome: string;
  dia_semana: string;
  lider_id?: string | null;
  criado_por?: string | null;
  imagem_url?: string | null;
  meta_celula?: number;
  meta_culto?: number;
  meta_evento?: number;
  lider?: { id: string; nome: string; avatar_url?: string | null } | null;
}

export interface KefelLiderConvite {
  id: string;
  token: string;
  nome: string;
  celula_id?: string | null;
  criado_por?: string | null;
  usado: boolean;
  usado_por?: string | null;
  usado_em?: string | null;
  created_at: string;
  kefel_celulas?: { id: string; nome: string; dia_semana?: string; imagem_url?: string | null } | null;
}

export interface KefelMembroConvite {
  id: string;
  celula_id: string;
  nome: string;
  data_nascimento?: string | null;
  batizado: boolean;
  cadastrado_por?: string | null;
  claimed_by?: string | null;
  claimed_at?: string | null;
  created_at: string;
}

export interface KefelEvento {
  id: string;
  titulo: string;
  descricao: string;
  imagem_url?: string | null;
  data_hora: string;
  preco: number;
  endereco: string;
  tipo: 'gratuito' | 'pago' | 'cota';
  banner_pos_y?: number;
  pix_key?: string | null;
  cota_desc?: string | null;
  criado_por?: string | null;
  kefel_eventos_inscritos?: Array<{ id: string; user_id: string }>;
}

export interface KefelFavorito {
  id: string;
  user_id: string;
  livro: string;
  capitulo: number;
  versiculo: number;
  texto: string;
  created_at?: string;
}

export interface KefelOracao {
  id: string;
  user_id: string;
  texto: string;
  respondida?: boolean;
  testemunho?: string | null;
  respondida_em?: string | null;
  created_at: string;
  profile?: { nome: string; avatar_url?: string | null } | null;
}

export interface KefelDevocional {
  id: string;
  titulo: string;
  conteudo: string;
  referencia?: string | null;
  book_id?: string | null;
  capitulo?: number | null;
  audio_url?: string | null;
  data_publicacao: string;
  criado_por?: string | null;
  created_at: string;
}

export interface KefelEstudo {
  id: string;
  titulo: string;
  semana_label?: string | null;
  referencia?: string | null;
  book_id?: string | null;
  capitulo?: number | null;
  resumo: string;
  perguntas: string[];
  aviso?: string | null;
  ativo: boolean;
  criado_por?: string | null;
  created_at: string;
}

export interface KefelCultoCheckin {
  id: string;
  codigo: string;
  titulo: string;
  ativo: boolean;
  expira_em?: string | null;
  criado_por?: string | null;
  created_at: string;
}

export interface KefelRelatorio {
  id: string;
  celula_id?: string | null;
  lider_id?: string | null;
  tipo: 'celula' | 'culto' | 'evento';
  presentes: number;
  visitantes?: number;
  decisoes?: number;
  observacoes?: string | null;
  presentes_nomes?: string[] | null;
  data: string;
  referencia?: string | null;
  meta_exigida?: number;
  created_at?: string;
  kefel_celulas?: { nome: string; imagem_url?: string | null } | null;
  lider?: { nome: string } | null;
}
