-- =================================================================
-- Kefel Discipulado v3 — Banco completo (tabelas, regras de acesso, funções)
-- Para montar o Kefel do zero num projeto Supabase, execute nesta ordem:
--   1. este arquivo
--   2. supabase_v3_cadastro_chat.sql
-- Pode dividir o projeto com outros sistemas: tudo aqui começa com kefel_ e
-- só enxerga os dados quem tem perfil no Kefel.
--
-- O primeiro master é definido por SQL (pela API todo perfil nasce 'membro'):
--   UPDATE public.kefel_profiles SET role = 'master' WHERE email = '...';
-- =================================================================

-- -----------------------------------------------------------------
-- Tabelas
-- -----------------------------------------------------------------
CREATE TABLE public.kefel_celulas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  dia_semana TEXT NOT NULL DEFAULT '',
  lider_id UUID,
  criado_por UUID,
  imagem_url TEXT,
  meta_celula INTEGER NOT NULL DEFAULT 0,
  meta_culto INTEGER NOT NULL DEFAULT 0,
  meta_evento INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.kefel_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'membro' CHECK (role IN ('master', 'lider', 'membro')),
  celula_id UUID REFERENCES public.kefel_celulas(id) ON DELETE SET NULL,
  telefone TEXT,
  data_nascimento DATE,
  batizado BOOLEAN NOT NULL DEFAULT false,
  avatar_url TEXT,
  tempo_leitura_total INTEGER NOT NULL DEFAULT 0,
  bible_progress JSONB DEFAULT '[]'::jsonb,
  last_bible_reading JSONB,
  reading_plans JSONB DEFAULT '{}'::jsonb,
  streak_days INTEGER NOT NULL DEFAULT 0,
  last_reading_date DATE,
  push_token TEXT,
  cultos_presenca INTEGER NOT NULL DEFAULT 0,
  celulas_presenca INTEGER NOT NULL DEFAULT 0,
  last_culto_claim TIMESTAMPTZ,
  badges JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.kefel_celulas
  ADD FOREIGN KEY (lider_id) REFERENCES public.kefel_profiles(id) ON DELETE SET NULL;

CREATE TABLE public.kefel_relatorios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  celula_id UUID NOT NULL REFERENCES public.kefel_celulas(id) ON DELETE CASCADE,
  lider_id UUID REFERENCES public.kefel_profiles(id) ON DELETE SET NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('celula', 'culto', 'evento')),
  data DATE NOT NULL DEFAULT current_date,
  referencia TEXT,
  presentes INTEGER NOT NULL DEFAULT 0,
  visitantes INTEGER NOT NULL DEFAULT 0,
  decisoes INTEGER NOT NULL DEFAULT 0,
  meta_exigida INTEGER NOT NULL DEFAULT 0,
  observacoes TEXT,
  presentes_nomes JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.kefel_membros_convites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  celula_id UUID NOT NULL REFERENCES public.kefel_celulas(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  data_nascimento DATE,
  batizado BOOLEAN NOT NULL DEFAULT false,
  cadastrado_por UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  claimed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  claimed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.kefel_lider_convites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token TEXT NOT NULL UNIQUE,
  nome TEXT NOT NULL,
  celula_id UUID REFERENCES public.kefel_celulas(id) ON DELETE CASCADE,
  criado_por UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  usado BOOLEAN NOT NULL DEFAULT false,
  usado_por UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  usado_em TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.kefel_eventos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo TEXT NOT NULL,
  descricao TEXT NOT NULL DEFAULT '',
  imagem_url TEXT,
  data_hora TIMESTAMPTZ NOT NULL,
  preco NUMERIC NOT NULL DEFAULT 0,
  endereco TEXT NOT NULL DEFAULT '',
  tipo TEXT NOT NULL DEFAULT 'gratuito' CHECK (tipo IN ('gratuito', 'pago', 'cota')),
  pix_key TEXT,
  cota_desc TEXT,
  banner_position TEXT DEFAULT 'center',
  banner_pos_y INTEGER DEFAULT 50,
  criado_por UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.kefel_eventos_inscritos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  evento_id UUID NOT NULL REFERENCES public.kefel_eventos(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.kefel_profiles(id) ON DELETE CASCADE,
  confirmado_em TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (evento_id, user_id)
);

CREATE TABLE public.kefel_favoritos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.kefel_profiles(id) ON DELETE CASCADE,
  livro TEXT NOT NULL,
  capitulo INTEGER NOT NULL,
  versiculo INTEGER NOT NULL,
  texto TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.kefel_leitura_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.kefel_profiles(id) ON DELETE CASCADE,
  livro TEXT,
  capitulo INTEGER,
  tempo_segundos INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.kefel_oracao (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.kefel_profiles(id) ON DELETE CASCADE,
  texto TEXT NOT NULL,
  respondida BOOLEAN NOT NULL DEFAULT false,
  testemunho TEXT,
  respondida_em TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.kefel_feed_interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.kefel_profiles(id) ON DELETE CASCADE,
  item_id UUID NOT NULL,
  item_type TEXT NOT NULL,
  interaction_type TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, item_id, interaction_type)
);

CREATE TABLE public.kefel_badge_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.kefel_profiles(id) ON DELETE CASCADE,
  badge_key TEXT NOT NULL CHECK (badge_key IN ('lider', 'discipulador')),
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'aprovado', 'rejeitado')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ,
  -- Aponta para auth.users: uma 2ª ligação com kefel_profiles deixaria
  -- ambígua a consulta "kefel_profiles(nome, avatar_url)" da tela Usuários
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE TABLE public.kefel_devocionais (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo TEXT NOT NULL,
  conteudo TEXT NOT NULL,
  referencia TEXT,
  book_id TEXT,
  capitulo INTEGER,
  audio_url TEXT,
  data_publicacao DATE NOT NULL DEFAULT current_date,
  criado_por UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.kefel_estudos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo TEXT NOT NULL,
  semana_label TEXT,
  referencia TEXT,
  book_id TEXT,
  capitulo INTEGER,
  resumo TEXT NOT NULL,
  perguntas JSONB NOT NULL DEFAULT '[]'::jsonb,
  aviso TEXT,
  ativo BOOLEAN NOT NULL DEFAULT true,
  criado_por UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.kefel_culto_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo TEXT NOT NULL UNIQUE,
  titulo TEXT NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT true,
  expira_em TIMESTAMPTZ,
  criado_por UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.kefel_culto_presencas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  checkin_id UUID NOT NULL REFERENCES public.kefel_culto_checkins(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.kefel_profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (checkin_id, user_id)
);

CREATE INDEX kefel_profiles_celula_idx ON public.kefel_profiles (celula_id);
CREATE INDEX kefel_celulas_lider_idx ON public.kefel_celulas (lider_id);
CREATE INDEX kefel_relatorios_busca_idx ON public.kefel_relatorios (celula_id, tipo, referencia);
CREATE INDEX kefel_membros_convites_celula_idx ON public.kefel_membros_convites (celula_id);
CREATE INDEX kefel_favoritos_user_idx ON public.kefel_favoritos (user_id);
CREATE INDEX kefel_leitura_logs_created_idx ON public.kefel_leitura_logs (created_at DESC);
CREATE INDEX kefel_leitura_logs_user_idx ON public.kefel_leitura_logs (user_id);
CREATE UNIQUE INDEX kefel_badge_requests_unique_pending
  ON public.kefel_badge_requests (user_id, badge_key) WHERE status = 'pendente';

-- -----------------------------------------------------------------
-- Quem é o usuário logado (SECURITY DEFINER evita recursão nas regras)
-- -----------------------------------------------------------------
CREATE FUNCTION public.kefel_role() RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT p.role FROM public.kefel_profiles p WHERE p.id = auth.uid() $$;

CREATE FUNCTION public.kefel_lidera(p_celula_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.kefel_profiles p
    WHERE p.id = auth.uid()
      AND (
        p.role = 'master'
        OR (p.role = 'lider' AND (
          p.celula_id = p_celula_id
          OR EXISTS (SELECT 1 FROM public.kefel_celulas c WHERE c.id = p_celula_id AND c.lider_id = p.id)
        ))
      )
  )
$$;

-- Pela API ninguém escolhe o próprio cargo nem se dá selo que depende de aprovação.
-- Funções SECURITY DEFINER rodam como dono do banco e não passam por este filtro.
CREATE FUNCTION public.kefel_protege_perfil() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
  v_selo TEXT;
  v_role TEXT;
BEGIN
  NEW.updated_at := now();
  IF current_user NOT IN ('anon', 'authenticated') THEN RETURN NEW; END IF;

  v_role := public.kefel_role();
  IF v_role = 'master' THEN RETURN NEW; END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.role := 'membro';
    NEW.email := lower(coalesce(auth.jwt() ->> 'email', NEW.email));
    NEW.badges := coalesce(NEW.badges, '[]'::jsonb) - 'lider' - 'discipulador';
    RETURN NEW;
  END IF;

  IF OLD.id <> auth.uid() THEN
    -- Líder editando membro da célula: só o batismo
    OLD.batizado := NEW.batizado;
    OLD.updated_at := now();
    RETURN OLD;
  END IF;

  NEW.id := OLD.id;
  NEW.role := OLD.role;
  NEW.email := OLD.email;
  -- Líder não assume outra célula trocando a do próprio perfil
  IF OLD.role = 'lider' THEN NEW.celula_id := OLD.celula_id; END IF;
  FOREACH v_selo IN ARRAY ARRAY['lider', 'discipulador'] LOOP
    IF coalesce(NEW.badges, '[]'::jsonb) ? v_selo AND NOT coalesce(OLD.badges, '[]'::jsonb) ? v_selo THEN
      NEW.badges := NEW.badges - v_selo;
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;

CREATE TRIGGER kefel_protege_perfil
  BEFORE INSERT OR UPDATE ON public.kefel_profiles
  FOR EACH ROW EXECUTE FUNCTION public.kefel_protege_perfil();

-- -----------------------------------------------------------------
-- Regras de acesso
-- -----------------------------------------------------------------
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'kefel_celulas', 'kefel_profiles', 'kefel_relatorios', 'kefel_membros_convites',
    'kefel_lider_convites', 'kefel_eventos', 'kefel_eventos_inscritos', 'kefel_favoritos',
    'kefel_leitura_logs', 'kefel_oracao', 'kefel_feed_interactions', 'kefel_badge_requests',
    'kefel_devocionais', 'kefel_estudos', 'kefel_culto_checkins', 'kefel_culto_presencas'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;

-- Sem login (cadastro e link de relatório): só as células e os nomes
GRANT SELECT ON public.kefel_celulas TO anon;
GRANT SELECT (id, nome, celula_id) ON public.kefel_profiles TO anon;

-- Células
CREATE POLICY celulas_ver ON public.kefel_celulas FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY celulas_criar ON public.kefel_celulas FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.kefel_role()) = 'master');
CREATE POLICY celulas_editar ON public.kefel_celulas FOR UPDATE TO authenticated
  USING ((SELECT public.kefel_role()) = 'master');
CREATE POLICY celulas_excluir ON public.kefel_celulas FOR DELETE TO authenticated
  USING ((SELECT public.kefel_role()) = 'master');

-- Perfis
CREATE POLICY perfis_ver_nomes ON public.kefel_profiles FOR SELECT TO anon USING (true);
CREATE POLICY perfis_ver ON public.kefel_profiles FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()) OR (SELECT public.kefel_role()) IS NOT NULL);
CREATE POLICY perfis_criar ON public.kefel_profiles FOR INSERT TO authenticated
  WITH CHECK (id = (SELECT auth.uid()));
CREATE POLICY perfis_editar ON public.kefel_profiles FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()) OR public.kefel_lidera(celula_id) OR (SELECT public.kefel_role()) = 'master')
  WITH CHECK (true);
CREATE POLICY perfis_excluir ON public.kefel_profiles FOR DELETE TO authenticated
  USING ((SELECT public.kefel_role()) = 'master' AND id <> (SELECT auth.uid()));

-- Relatórios (o link público usa as funções kefel_*_relatorio_link)
CREATE POLICY relatorios_ver ON public.kefel_relatorios FOR SELECT TO authenticated
  USING (public.kefel_lidera(celula_id));
CREATE POLICY relatorios_criar ON public.kefel_relatorios FOR INSERT TO authenticated
  WITH CHECK (public.kefel_lidera(celula_id));
CREATE POLICY relatorios_editar ON public.kefel_relatorios FOR UPDATE TO authenticated
  USING (public.kefel_lidera(celula_id));
CREATE POLICY relatorios_excluir ON public.kefel_relatorios FOR DELETE TO authenticated
  USING (public.kefel_lidera(celula_id));

-- Pré-cadastro de membros (todos veem: a Home mostra os aniversariantes)
CREATE POLICY convites_ver ON public.kefel_membros_convites FOR SELECT TO authenticated
  USING ((SELECT public.kefel_role()) IS NOT NULL);
CREATE POLICY convites_criar ON public.kefel_membros_convites FOR INSERT TO authenticated
  WITH CHECK (public.kefel_lidera(celula_id));
CREATE POLICY convites_editar ON public.kefel_membros_convites FOR UPDATE TO authenticated
  USING (public.kefel_lidera(celula_id));
CREATE POLICY convites_excluir ON public.kefel_membros_convites FOR DELETE TO authenticated
  USING (public.kefel_lidera(celula_id));

-- Convites de líder: quem tem o link usa kefel_convite_lider / accept_leader_invite
CREATE POLICY lider_convites_master ON public.kefel_lider_convites FOR ALL TO authenticated
  USING ((SELECT public.kefel_role()) = 'master');

-- Eventos
CREATE POLICY eventos_ver ON public.kefel_eventos FOR SELECT TO authenticated
  USING ((SELECT public.kefel_role()) IS NOT NULL);
CREATE POLICY eventos_criar ON public.kefel_eventos FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.kefel_role()) IN ('master', 'lider') AND criado_por = (SELECT auth.uid()));
CREATE POLICY eventos_editar ON public.kefel_eventos FOR UPDATE TO authenticated
  USING ((SELECT public.kefel_role()) = 'master'
    OR ((SELECT public.kefel_role()) = 'lider' AND criado_por = (SELECT auth.uid())));
CREATE POLICY eventos_excluir ON public.kefel_eventos FOR DELETE TO authenticated
  USING ((SELECT public.kefel_role()) = 'master'
    OR ((SELECT public.kefel_role()) = 'lider' AND criado_por = (SELECT auth.uid())));

-- Devocional e estudo: líderes e master publicam, todos leem
CREATE POLICY devocionais_ver ON public.kefel_devocionais FOR SELECT TO authenticated
  USING ((SELECT public.kefel_role()) IS NOT NULL);
CREATE POLICY devocionais_criar ON public.kefel_devocionais FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.kefel_role()) IN ('master', 'lider'));
CREATE POLICY devocionais_excluir ON public.kefel_devocionais FOR DELETE TO authenticated
  USING ((SELECT public.kefel_role()) IN ('master', 'lider'));
CREATE POLICY estudos_ver ON public.kefel_estudos FOR SELECT TO authenticated
  USING ((SELECT public.kefel_role()) IS NOT NULL);
CREATE POLICY estudos_criar ON public.kefel_estudos FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.kefel_role()) IN ('master', 'lider'));
CREATE POLICY estudos_editar ON public.kefel_estudos FOR UPDATE TO authenticated
  USING ((SELECT public.kefel_role()) IN ('master', 'lider'));
CREATE POLICY estudos_excluir ON public.kefel_estudos FOR DELETE TO authenticated
  USING ((SELECT public.kefel_role()) IN ('master', 'lider'));

-- Coisas de cada pessoa: todos os membros veem, só o dono cria e apaga
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['kefel_eventos_inscritos', 'kefel_favoritos', 'kefel_leitura_logs',
                           'kefel_oracao', 'kefel_feed_interactions'] LOOP
    EXECUTE format($p$CREATE POLICY ver ON public.%I FOR SELECT TO authenticated
      USING ((SELECT public.kefel_role()) IS NOT NULL)$p$, t);
    EXECUTE format($p$CREATE POLICY criar ON public.%I FOR INSERT TO authenticated
      WITH CHECK (user_id = (SELECT auth.uid()))$p$, t);
    EXECUTE format($p$CREATE POLICY excluir ON public.%I FOR DELETE TO authenticated
      USING (user_id = (SELECT auth.uid()) OR (SELECT public.kefel_role()) = 'master')$p$, t);
  END LOOP;
END $$;

-- Selos que dependem de aprovação
CREATE POLICY selos_ver ON public.kefel_badge_requests FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.kefel_role()) = 'master');
CREATE POLICY selos_pedir ON public.kefel_badge_requests FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND status = 'pendente');
CREATE POLICY selos_revisar ON public.kefel_badge_requests FOR UPDATE TO authenticated
  USING ((SELECT public.kefel_role()) = 'master');

-- QR do culto: a presença entra por claim_culto_qr
CREATE POLICY checkins_master ON public.kefel_culto_checkins FOR ALL TO authenticated
  USING ((SELECT public.kefel_role()) = 'master');
CREATE POLICY presencas_ver ON public.kefel_culto_presencas FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT public.kefel_role()) = 'master');

-- -----------------------------------------------------------------
-- Convite de líder
-- -----------------------------------------------------------------
CREATE FUNCTION public.kefel_convite_lider(p_token TEXT) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'id', i.id, 'token', i.token, 'nome', i.nome, 'celula_id', i.celula_id,
    'usado', i.usado, 'created_at', i.created_at,
    'kefel_celulas', CASE WHEN c.id IS NULL THEN NULL ELSE jsonb_build_object(
      'id', c.id, 'nome', c.nome, 'dia_semana', c.dia_semana, 'imagem_url', c.imagem_url) END
  )
  FROM public.kefel_lider_convites i
  LEFT JOIN public.kefel_celulas c ON c.id = i.celula_id
  WHERE i.token = p_token
$$;

CREATE FUNCTION public.accept_leader_invite(p_token TEXT, p_telefone TEXT DEFAULT NULL) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_inv public.kefel_lider_convites;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'message', 'Faça login para ativar o convite.');
  END IF;
  SELECT * INTO v_inv FROM public.kefel_lider_convites WHERE token = p_token FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'Convite não encontrado.');
  END IF;
  IF v_inv.usado THEN
    IF v_inv.usado_por = v_uid THEN RETURN jsonb_build_object('success', true); END IF;
    RETURN jsonb_build_object('success', false, 'message', 'Este convite já foi utilizado.');
  END IF;

  -- O app pode ainda não ter criado o perfil da conta nova
  INSERT INTO public.kefel_profiles (id, nome, email, role, celula_id, telefone)
  SELECT v_uid, v_inv.nome, lower(coalesce(u.email, '')), 'lider', v_inv.celula_id, nullif(p_telefone, '')
  FROM auth.users u WHERE u.id = v_uid
  ON CONFLICT (id) DO UPDATE
    SET role = CASE WHEN public.kefel_profiles.role = 'master' THEN 'master' ELSE 'lider' END,
        celula_id = coalesce(EXCLUDED.celula_id, public.kefel_profiles.celula_id),
        telefone = coalesce(EXCLUDED.telefone, public.kefel_profiles.telefone);

  IF v_inv.celula_id IS NOT NULL THEN
    UPDATE public.kefel_celulas SET lider_id = v_uid WHERE id = v_inv.celula_id;
  END IF;
  UPDATE public.kefel_lider_convites
     SET usado = true, usado_por = v_uid, usado_em = now()
   WHERE id = v_inv.id;
  RETURN jsonb_build_object('success', true);
END;
$$;

-- -----------------------------------------------------------------
-- Relatório pelo link, sem login: abre e salva um relatório por vez
-- -----------------------------------------------------------------
CREATE FUNCTION public.kefel_abrir_relatorio_link(p_celula_id UUID, p_tipo TEXT, p_referencia TEXT) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT jsonb_build_object('presentes_nomes', r.presentes_nomes, 'decisoes', r.decisoes, 'observacoes', r.observacoes)
  FROM public.kefel_relatorios r
  WHERE r.celula_id = p_celula_id AND r.tipo = p_tipo AND r.referencia = p_referencia
  ORDER BY r.created_at DESC LIMIT 1
$$;

CREATE FUNCTION public.kefel_enviar_relatorio_link(
  p_celula_id UUID, p_tipo TEXT, p_referencia TEXT, p_nomes TEXT[],
  p_visitantes INTEGER DEFAULT 0, p_decisoes INTEGER DEFAULT 0, p_observacoes TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_cel public.kefel_celulas;
  v_total INTEGER := coalesce(cardinality(p_nomes), 0);
BEGIN
  SELECT * INTO v_cel FROM public.kefel_celulas WHERE id = p_celula_id;
  IF NOT FOUND OR coalesce(btrim(p_referencia), '') = '' OR p_tipo NOT IN ('celula', 'culto', 'evento') THEN
    RETURN jsonb_build_object('success', false, 'message', 'Link de relatório inválido.');
  END IF;
  IF v_total = 0 OR v_total > 500 OR length(p_referencia) > 200 OR length(p_observacoes) > 5000
     OR EXISTS (SELECT 1 FROM unnest(p_nomes) n WHERE n IS NULL OR length(n) > 120) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Confira os nomes marcados e tente de novo.');
  END IF;

  DELETE FROM public.kefel_relatorios
   WHERE celula_id = p_celula_id AND tipo = p_tipo AND referencia = p_referencia;
  INSERT INTO public.kefel_relatorios
    (celula_id, lider_id, tipo, data, referencia, presentes, visitantes, decisoes, observacoes, presentes_nomes, meta_exigida)
  VALUES
    (p_celula_id, v_cel.lider_id, p_tipo, (now() AT TIME ZONE 'America/Sao_Paulo')::date, p_referencia, v_total,
     greatest(coalesce(p_visitantes, 0), 0), greatest(coalesce(p_decisoes, 0), 0), nullif(btrim(p_observacoes), ''),
     to_jsonb(p_nomes),
     CASE p_tipo WHEN 'celula' THEN v_cel.meta_celula WHEN 'culto' THEN v_cel.meta_culto ELSE v_cel.meta_evento END);
  RETURN jsonb_build_object('success', true);
END;
$$;

-- -----------------------------------------------------------------
-- Presença no culto pelo QR e testemunho de oração respondida
-- -----------------------------------------------------------------
CREATE FUNCTION public.claim_culto_qr(p_codigo TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_culto public.kefel_culto_checkins;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.kefel_profiles WHERE id = v_uid) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Faça login para confirmar sua presença.');
  END IF;
  SELECT * INTO v_culto FROM public.kefel_culto_checkins WHERE codigo = p_codigo;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'QR Code não encontrado.');
  END IF;
  IF NOT v_culto.ativo OR v_culto.expira_em < now() THEN
    RETURN jsonb_build_object('success', false, 'message', 'Este QR Code já foi encerrado.');
  END IF;

  INSERT INTO public.kefel_culto_presencas (checkin_id, user_id)
  VALUES (v_culto.id, v_uid) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', true, 'titulo', v_culto.titulo, 'message', 'Sua presença já estava confirmada!');
  END IF;

  UPDATE public.kefel_profiles
     SET cultos_presenca = cultos_presenca + 1,
         last_culto_claim = now(),
         badges = CASE WHEN coalesce(badges, '[]'::jsonb) ? 'culto' THEN badges
                       ELSE coalesce(badges, '[]'::jsonb) || '["culto"]'::jsonb END
   WHERE id = v_uid;
  RETURN jsonb_build_object('success', true, 'titulo', v_culto.titulo, 'message', 'Presença confirmada!');
END;
$$;

CREATE FUNCTION public.mark_prayer_answered(p_prayer_id UUID, p_testemunho TEXT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  UPDATE public.kefel_oracao
     SET respondida = true, testemunho = p_testemunho, respondida_em = now()
   WHERE id = p_prayer_id AND (user_id = auth.uid() OR public.kefel_role() = 'master');
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'Pedido não encontrado.');
  END IF;
  RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.kefel_role(), public.kefel_lidera(UUID), public.kefel_protege_perfil(),
  public.kefel_convite_lider(TEXT), public.accept_leader_invite(TEXT, TEXT),
  public.kefel_abrir_relatorio_link(UUID, TEXT, TEXT),
  public.kefel_enviar_relatorio_link(UUID, TEXT, TEXT, TEXT[], INTEGER, INTEGER, TEXT),
  public.claim_culto_qr(TEXT), public.mark_prayer_answered(UUID, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.kefel_role(), public.kefel_lidera(UUID),
  public.accept_leader_invite(TEXT, TEXT), public.claim_culto_qr(TEXT), public.mark_prayer_answered(UUID, TEXT)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.kefel_convite_lider(TEXT),
  public.kefel_abrir_relatorio_link(UUID, TEXT, TEXT),
  public.kefel_enviar_relatorio_link(UUID, TEXT, TEXT, TEXT[], INTEGER, INTEGER, TEXT)
  TO anon, authenticated;

-- -----------------------------------------------------------------
-- Fotos e áudios (leitura pública pelo link; cada um mexe no que enviou)
-- -----------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES
  ('avatars', 'avatars', true, 10485760, ARRAY['image/*']),
  ('kefel-eventos', 'kefel-eventos', true, 10485760, ARRAY['image/*']),
  ('lesson-audios', 'lesson-audios', true, 52428800, ARRAY['audio/*', 'video/mp4', 'video/webm'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY kefel_enviar ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    (bucket_id = 'avatars' AND name LIKE (SELECT auth.uid())::text || '\_%')
    OR (bucket_id IN ('kefel-eventos', 'lesson-audios') AND (SELECT public.kefel_role()) IN ('master', 'lider'))
  );
CREATE POLICY kefel_ver_proprios ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id IN ('avatars', 'kefel-eventos', 'lesson-audios') AND owner_id = (SELECT auth.uid())::text);
CREATE POLICY kefel_trocar_proprios ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id IN ('avatars', 'kefel-eventos', 'lesson-audios') AND owner_id = (SELECT auth.uid())::text);

-- Ranking, orações e presença ao vivo
ALTER PUBLICATION supabase_realtime ADD TABLE public.kefel_leitura_logs, public.kefel_profiles,
  public.kefel_oracao, public.kefel_feed_interactions, public.kefel_culto_presencas;

NOTIFY pgrst, 'reload schema';
