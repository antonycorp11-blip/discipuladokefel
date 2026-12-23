-- =================================================================
-- Kefel Discipulado v2.3 — Cadastro do membro em forma de chat
-- Execute no Supabase SQL Editor. Pode rodar mais de uma vez sem problema.
--
-- O que faz:
--   1. kefel_nomes_da_celula: lista os nomes que o líder já colocou nos
--      relatórios e no pré-cadastro, dizendo quem já tem conta.
--   2. kefel_concluir_cadastro: salva o cadastro completo do membro logado
--      e troca o nome curto do relatório ("João") pelo nome completo, para
--      a presença antiga continuar contando para a pessoa certa.
-- =================================================================

ALTER TABLE public.kefel_profiles
  ADD COLUMN IF NOT EXISTS data_nascimento DATE,
  ADD COLUMN IF NOT EXISTS batizado BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS badges JSONB DEFAULT '[]'::jsonb;

-- Compara nomes ignorando maiúsculas, acentos e espaços repetidos
CREATE OR REPLACE FUNCTION public.kefel_norm_nome(p_nome TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT translate(
    lower(btrim(regexp_replace(coalesce(p_nome, ''), '\s+', ' ', 'g'))),
    'áàâãäéèêëíìîïóòôõöúùûüçñ',
    'aaaaaeeeeiiiiooooouuuucn'
  );
$$;

-- -----------------------------------------------------------------
-- 1. Nomes da célula (chamada antes do login, só devolve nomes)
-- -----------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.kefel_nomes_da_celula(p_celula_id UUID)
RETURNS TABLE (nome TEXT, convite_id UUID, ja_cadastrado BOOLEAN)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH todos AS (
    -- Quem já tem conta na célula
    SELECT p.nome, NULL::uuid AS convite_id, true AS ja_cadastrado, 1 AS prioridade
    FROM public.kefel_profiles p
    WHERE p.celula_id = p_celula_id
    UNION ALL
    -- Quem o líder pré-cadastrou e ainda não entrou
    SELECT c.nome, c.id, false, 2
    FROM public.kefel_membros_convites c
    WHERE c.celula_id = p_celula_id AND c.claimed_by IS NULL
    UNION ALL
    -- Quem apareceu em algum relatório da célula
    SELECT n.nome, NULL::uuid, false, 3
    FROM public.kefel_relatorios r
    CROSS JOIN LATERAL jsonb_array_elements_text(
      CASE WHEN jsonb_typeof(r.presentes_nomes) = 'array' THEN r.presentes_nomes ELSE '[]'::jsonb END
    ) AS n(nome)
    WHERE r.celula_id = p_celula_id
      -- Nome curto de alguém que já fez o cadastro: não repete na lista
      AND NOT EXISTS (
        SELECT 1
        FROM public.kefel_membros_convites c
        WHERE c.celula_id = p_celula_id
          AND c.claimed_by IS NOT NULL
          AND public.kefel_norm_nome(c.nome) = public.kefel_norm_nome(n.nome)
      )
  ),
  unicos AS (
    SELECT DISTINCT ON (public.kefel_norm_nome(t.nome))
      btrim(t.nome) AS nome, t.convite_id, t.ja_cadastrado
    FROM todos t
    WHERE public.kefel_norm_nome(t.nome) <> ''
    ORDER BY public.kefel_norm_nome(t.nome), t.prioridade
  )
  SELECT u.nome, u.convite_id, u.ja_cadastrado
  FROM unicos u
  ORDER BY u.ja_cadastrado, public.kefel_norm_nome(u.nome);
$$;

-- -----------------------------------------------------------------
-- 2. Conclui o cadastro do usuário logado
-- -----------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.kefel_concluir_cadastro(
  p_nome TEXT,
  p_celula_id UUID DEFAULT NULL,
  p_nome_relatorio TEXT DEFAULT NULL,
  p_convite_id UUID DEFAULT NULL,
  p_data_nascimento DATE DEFAULT NULL,
  p_batizado BOOLEAN DEFAULT false,
  p_cursao BOOLEAN DEFAULT false,
  p_ctl BOOLEAN DEFAULT false,
  p_telefone TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_nome TEXT := btrim(regexp_replace(coalesce(p_nome, ''), '\s+', ' ', 'g'));
  v_alias TEXT := public.kefel_norm_nome(p_nome_relatorio);
  v_convite UUID;
  v_badges JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', 'Faça login para concluir o cadastro.');
  END IF;
  IF v_nome = '' THEN
    RETURN jsonb_build_object('success', false, 'message', 'Informe seu nome completo.');
  END IF;

  SELECT CASE WHEN jsonb_typeof(p.badges) = 'array' THEN p.badges ELSE '[]'::jsonb END
    INTO v_badges
    FROM public.kefel_profiles p
   WHERE p.id = v_uid
     FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'Perfil não encontrado.');
  END IF;

  IF p_cursao AND NOT v_badges ? 'cursao' THEN
    v_badges := v_badges || '["cursao"]'::jsonb;
  END IF;
  IF p_ctl AND NOT v_badges ? 'ctl' THEN
    v_badges := v_badges || '["ctl"]'::jsonb;
  END IF;

  UPDATE public.kefel_profiles
     SET nome = v_nome,
         -- Líder só troca de célula pelo master
         celula_id = CASE WHEN role = 'lider' THEN celula_id ELSE coalesce(p_celula_id, celula_id) END,
         data_nascimento = coalesce(p_data_nascimento, data_nascimento),
         batizado = coalesce(p_batizado, false),
         telefone = coalesce(nullif(p_telefone, ''), telefone),
         badges = v_badges
   WHERE id = v_uid;

  -- Liga a conta ao nome escolhido, se ninguém ficou com ele antes
  IF p_celula_id IS NOT NULL AND v_alias <> '' THEN
    -- Evita que duas pessoas fiquem com o mesmo nome ao mesmo tempo
    PERFORM pg_advisory_xact_lock(hashtext(p_celula_id::text || v_alias));

    UPDATE public.kefel_membros_convites c
       SET claimed_by = v_uid, claimed_at = now()
     WHERE c.id = (
       SELECT c2.id
       FROM public.kefel_membros_convites c2
       WHERE c2.celula_id = p_celula_id
         AND c2.claimed_by IS NULL
         AND (c2.id = p_convite_id OR public.kefel_norm_nome(c2.nome) = v_alias)
       ORDER BY (c2.id = p_convite_id) DESC NULLS LAST
       LIMIT 1
     )
    RETURNING c.id INTO v_convite;

    -- O nome só existia nos relatórios: registra a ligação agora
    IF v_convite IS NULL
       AND NOT EXISTS (
         SELECT 1 FROM public.kefel_membros_convites c
         WHERE c.celula_id = p_celula_id AND public.kefel_norm_nome(c.nome) = v_alias
       )
       AND NOT EXISTS (
         SELECT 1 FROM public.kefel_profiles p
         WHERE p.celula_id = p_celula_id AND p.id <> v_uid
           AND public.kefel_norm_nome(p.nome) = v_alias
       )
       AND EXISTS (
         SELECT 1
         FROM public.kefel_relatorios r
         CROSS JOIN LATERAL jsonb_array_elements_text(
           CASE WHEN jsonb_typeof(r.presentes_nomes) = 'array' THEN r.presentes_nomes ELSE '[]'::jsonb END
         ) AS n(nome)
         WHERE r.celula_id = p_celula_id AND public.kefel_norm_nome(n.nome) = v_alias
       )
    THEN
      INSERT INTO public.kefel_membros_convites
        (celula_id, nome, data_nascimento, batizado, claimed_by, claimed_at)
      VALUES
        (p_celula_id, btrim(p_nome_relatorio), p_data_nascimento, coalesce(p_batizado, false), v_uid, now())
      RETURNING id INTO v_convite;
    END IF;

    -- Troca o nome curto pelo completo nos relatórios da célula. O nome
    -- original continua guardado em kefel_membros_convites.nome.
    IF v_convite IS NOT NULL THEN
      UPDATE public.kefel_relatorios r
         SET presentes_nomes = (
           SELECT jsonb_agg(
             CASE WHEN public.kefel_norm_nome(e.nome) = v_alias THEN to_jsonb(v_nome) ELSE to_jsonb(e.nome) END
             ORDER BY e.ordem
           )
           FROM jsonb_array_elements_text(r.presentes_nomes) WITH ORDINALITY AS e(nome, ordem)
         )
       WHERE r.celula_id = p_celula_id
         AND jsonb_typeof(r.presentes_nomes) = 'array'
         AND EXISTS (
           SELECT 1
           FROM jsonb_array_elements_text(
             CASE WHEN jsonb_typeof(r.presentes_nomes) = 'array' THEN r.presentes_nomes ELSE '[]'::jsonb END
           ) AS n(nome)
           WHERE public.kefel_norm_nome(n.nome) = v_alias
         );
    END IF;
  END IF;

  RETURN jsonb_build_object('success', true, 'nome_vinculado', v_convite IS NOT NULL);
END;
$$;

REVOKE ALL ON FUNCTION public.kefel_nomes_da_celula(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.kefel_nomes_da_celula(UUID) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.kefel_concluir_cadastro(TEXT, UUID, TEXT, UUID, DATE, BOOLEAN, BOOLEAN, BOOLEAN, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.kefel_concluir_cadastro(TEXT, UUID, TEXT, UUID, DATE, BOOLEAN, BOOLEAN, BOOLEAN, TEXT) TO authenticated;

-- Faz a API do Supabase enxergar as funções novas na hora
NOTIFY pgrst, 'reload schema';
