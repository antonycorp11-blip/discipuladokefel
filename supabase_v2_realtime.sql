-- =================================================================
-- Kefel Discipulado v2.0 — Habilitar Realtime + Colunas Garantidas
-- Execute este script no Supabase SQL Editor (uma única vez)
-- =================================================================

-- 1. Garantir colunas extras em kefel_relatorios (visitantes, decisoes, observacoes)
ALTER TABLE public.kefel_relatorios
  ADD COLUMN IF NOT EXISTS visitantes INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS decisoes INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS observacoes TEXT,
  ADD COLUMN IF NOT EXISTS referencia TEXT,
  ADD COLUMN IF NOT EXISTS meta_exigida INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS presentes_nomes JSONB DEFAULT '[]'::jsonb;

-- 2. Garantir colunas em kefel_profiles
ALTER TABLE public.kefel_profiles
  ADD COLUMN IF NOT EXISTS cultos_presenca INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS celulas_presenca INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_culto_claim TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS badges JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS bible_progress JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS last_bible_reading JSONB;

-- 3. Habilitar Supabase Realtime para Ranking ao Vivo e Pedidos de Oração
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'kefel_leitura_logs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.kefel_leitura_logs;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'kefel_profiles'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.kefel_profiles;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'kefel_oracao'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.kefel_oracao;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'kefel_feed_interactions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.kefel_feed_interactions;
  END IF;
END $$;
